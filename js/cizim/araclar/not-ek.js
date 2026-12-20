"use strict";

// Ek not ve işaret araçları ("Notlar" kategorisi). Önek: notEk / NOT_EK_.
//   Balon       2 nokta (hedef uç, kutu merkezi): hedefe kuyruklu metin balonu.
//   Not         1 nokta: küçük not simgesi; üstüne gelince ya da seçilince sarılmış metin kartı açılır.
//   Fiyat notu  2 nokta (fiyat noktası, kutu merkezi): noktanın fiyatını ve sarılmış notu gösteren bağlı kutu.
//   Tabela      1 nokta (direğin dibi): direğin tepesinde sarılmış metin levhası.
//   Simge       1 nokta: 12 özgün vektör işaret (emoji değil, canvas çizimi; hazirStiller ile seçilir).
// Tüm metin alanları kisisel: true (şablona ve varsayılana girmez). Uzun metinler satırlara sarılır.

const NOT_EK_YAZI_BOYUT = 12;
const NOT_EK_DOLGU_X = 9;
const NOT_EK_DOLGU_Y = 7;
const NOT_EK_NOT_BOY = { en: 22, boy: 18, ayak: 6 };
const NOT_EK_TABELA_DIREK = 24;
const NOT_EK_SIMGE_YARICAP = [10, 13, 17, 22];

// id → { kutu: {x, y, w, h}, kart?: {x, y, w, h}, uc?: {x, y}, hedef?: {x, y}, direk?: {x, y0, y1} }
const notEkYerler = new Map();

let notEkOlcuCtx = null;
function notEkCtxAl() {
  if (notEkOlcuCtx) return notEkOlcuCtx;
  if (typeof document !== "undefined") {
    const tuval = document.createElement("canvas");
    notEkOlcuCtx = tuval.getContext("2d");
  }
  return notEkOlcuCtx;
}

function notEkParcaUzaklik(x, y, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, boy2 = dx * dx + dy * dy;
  if (boy2 < 1e-12) return Math.hypot(x - x0, y - y0);
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / boy2));
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
}

const notEkKutuda = (k, x, y, pay = 2) => !!k && x >= k.x - pay && x <= k.x + k.w + pay && y >= k.y - pay && y <= k.y + k.h + pay;

function notEkDortgenYolu(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

// Uzun metni maxGenislik (piksel) içinde kelimelere göre sarar; tek kelime sığmazsa harf harf kırar.
function notEkSatirSar(ctx, metin, maxGenislik, stil = {}) {
  const boyut = stil.metinBoyut ?? NOT_EK_YAZI_BOYUT;
  const font = cizimMetinFontu(stil, boyut), satirH = Math.ceil(boyut * 4 / 3);
  const mCtx = ctx || notEkCtxAl();
  const olc = (s) => (mCtx ? mCtx.measureText(s).width : s.length * boyut * 0.6);
  if (mCtx) mCtx.font = font;
  const temiz = String(metin ?? "").replace(/\r\n?/g, "\n");
  const paragraflar = temiz.split("\n");
  const satirlar = [];
  let enGenis = 0;
  const satirEkle = (s) => {
    satirlar.push(s);
    const w = Math.ceil(olc(s));
    if (w > enGenis) enGenis = w;
  };
  const kelimeKir = (kelime) => {
    let parca = "";
    for (const ch of kelime) {
      const deneme = parca + ch;
      if (parca && olc(deneme) > maxGenislik) {
        satirEkle(parca);
        parca = ch;
      } else {
        parca = deneme;
      }
    }
    return parca;
  };
  for (const paragraf of paragraflar) {
    const p = paragraf.trim();
    if (!p) {
      satirEkle("");
      continue;
    }
    const kelimeler = p.split(/\s+/);
    let satir = "";
    for (const kelime of kelimeler) {
      const aday = satir ? `${satir} ${kelime}` : kelime;
      if (olc(aday) <= maxGenislik) {
        satir = aday;
        continue;
      }
      if (satir) {
        satirEkle(satir);
        satir = "";
      }
      if (olc(kelime) <= maxGenislik) satir = kelime;
      else satir = kelimeKir(kelime);
    }
    if (satir) satirEkle(satir);
  }
  return { satirlar: satirlar.length ? satirlar : [""], enGenis, font, satirH };
}

function notEkMetinCiz(ctx, metin, x, y, w, stil, renk, varsayilanHiza = "sol") {
  const hiza = stil.metinHiza ?? varsayilanHiza;
  ctx.font = metin.font;
  ctx.textAlign = hiza === "orta" ? "center" : hiza === "sag" ? "right" : "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = stil.metinRenk || renk;
  const mx = hiza === "orta" ? x + w / 2 : hiza === "sag" ? x + w - NOT_EK_DOLGU_X : x + NOT_EK_DOLGU_X;
  metin.satirlar.forEach((s, i) => ctx.fillText(s, mx, y + i * metin.satirH));
}

function notEkDuzenle(c) {
  if (c && !cizimKilitliMi(c) && typeof stilMetinDuzenle === "function") stilMetinDuzenle(c);
}

function notEkOpaklik(stil, varsayilan = 0.92) {
  const v = Number(stil.dolguSaydamlik);
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : varsayilan;
}

function notEkYaziRengi(dolgu, opaklik) {
  return opaklik >= 0.55 ? zemineYazi(dolgu) : renkler().anaYazi;
}

// Kartlar yazıya göre boylanır; dikey hizaya ayrılmış boş alan yoktur.
const NOT_EK_METIN_AYARLARI = {
  metinDikeyHiza: false,
  metinVarsayilanlari: (stil) => ({
    hiza: "sol", renk: notEkYaziRengi(stil.dolgu || renkler().zemin, notEkOpaklik(stil, 0.94)),
  }),
};

function notEkKutuCiz(ctx, x, y, w, h, r, stil, secili, varsayilanOp = 0.92) {
  const op = notEkOpaklik(stil, varsayilanOp);
  const dolgu = stil.dolgu || renkler().zemin;
  ctx.fillStyle = cizimRgba(renkler().zemin, 0.85);
  notEkDortgenYolu(ctx, x, y, w, h, r);
  ctx.fill();
  if (op > 0) {
    ctx.fillStyle = cizimRgba(dolgu, op);
    notEkDortgenYolu(ctx, x, y, w, h, r);
    ctx.fill();
  }
  ctx.setLineDash([]);
  ctx.lineWidth = Math.max(1, Number(stil.kalinlik) || 1.2) + (secili ? 1 : 0);
  ctx.strokeStyle = stil.renk;
  notEkDortgenYolu(ctx, x, y, w, h, r);
  ctx.stroke();
  return { op, dolgu };
}

// Kutu merkezinden (cx, cy) hedefe (tx, ty) giden doğrunun kutu kenarını kestiği nokta ve yönü.
function notEkKenarKesisimi(cx, cy, w, h, tx, ty) {
  const dx = tx - cx, dy = ty - cy;
  const hw = w / 2, hh = h / 2;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return null;
  if (Math.abs(dx) <= hw && Math.abs(dy) <= hh) return null;
  const sx = Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity;
  const sy = Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity;
  const u = Math.min(sx, sy);
  return { x: cx + dx * u, y: cy + dy * u, dx, dy, u };
}

function notEkTemizMetin(stil) {
  return typeof stil?.metin === "string" ? stil.metin.trim() : "";
}

// ─── 1. Balon (callout: 2 nokta — hedef, kutu merkezi) ──────────────────────
cizim.turEkle("balon", {
  ...NOT_EK_METIN_AYARLARI,
  ad: "Balon",
  ikon: '<path d="M3.5 4h13a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H9.5l-4.5 3.8v-3.8H3.5A1.5 1.5 0 0 1 2 11.5v-6A1.5 1.5 0 0 1 3.5 4z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M5.5 7.5h9M5.5 10h6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
  kategori: "notlar", sira: 97,
  ipucuEk: "İki tık: hedef nokta ve balon kutusu · Çift tık: metin",
  nokta: 2,
  varsayilanStil: {
    renk: "var(--m-gosterge-1)",
    dolgu: "var(--m-kutu)",
    dolguSaydamlik: 0.94,
    kalinlik: 1.5,
  },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Kenar" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" },
    { alan: "metin", tip: "metin", ad: "Metin", yerTutucu: "Balon metni", kisisel: true },
  ],
  ayarCubukta: false,
  ayarlar: notEkDuzenle,
  tutamakImleci: "move",
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p);
    const x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
    if (![x0, y0, x1, y1].every((v) => v != null && Number.isFinite(v))) { notEkYerler.delete(c.id); return; }
    const metin = notEkTemizMetin(stil) || "Balon";
    const sar = notEkSatirSar(ctx, metin, 180, stil);
    const w = Math.max(52, sar.enGenis + NOT_EK_DOLGU_X * 2);
    const h = sar.satirlar.length * sar.satirH + NOT_EK_DOLGU_Y * 2;
    const kx = x1 - w / 2, ky = y1 - h / 2;
    const kes = notEkKenarKesisimi(x1, y1, w, h, x0, y0);
    if (kes) {
      const l = Math.hypot(x0 - kes.x, y0 - kes.y) || 1;
      const nx = -(y0 - kes.y) / l, ny = (x0 - kes.x) / l;
      const taban = Math.min(7, w * 0.25, h * 0.35);
      const ax = kes.x + nx * taban, ay = kes.y + ny * taban;
      const bx = kes.x - nx * taban, by = kes.y - ny * taban;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(x0, y0);
      ctx.lineTo(bx, by);
      ctx.closePath();
      ctx.fillStyle = cizimRgba(stil.dolgu || renkler().zemin, notEkOpaklik(stil, 0.94));
      ctx.fill();
      ctx.setLineDash([]);
      ctx.lineWidth = Math.max(1, Number(stil.kalinlik) || 1.5) + (secili ? 1 : 0);
      ctx.strokeStyle = stil.renk;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(x0, y0);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x0, y0, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = stil.renk;
      ctx.fill();
    }
    const { op, dolgu } = notEkKutuCiz(ctx, kx, ky, w, h, 5, stil, secili, 0.94);
    notEkMetinCiz(ctx, sar, kx, ky + NOT_EK_DOLGU_Y + 1, w, stil, notEkYaziRengi(dolgu, op));
    notEkYerler.set(c.id, { kutu: { x: kx, y: ky, w, h }, uc: { x: x0, y: y0 }, hedef: { x: x1, y: y1 } });
  },
  isabet(c, x, y) {
    const yer = notEkYerler.get(c.id);
    if (yer) {
      if (notEkKutuda(yer.kutu, x, y)) return "govde";
      if (yer.uc && yer.hedef && notEkParcaUzaklik(x, y, yer.uc.x, yer.uc.y, yer.hedef.x, yer.hedef.y) <= YAKINLIK) return "govde";
      return null;
    }
    const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p), x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
    if (![x0, y0, x1, y1].every((v) => v != null && Number.isFinite(v))) return null;
    return notEkParcaUzaklik(x, y, x0, y0, x1, y1) <= YAKINLIK ? "govde" : null;
  },
  silinince(c) { notEkYerler.delete(c.id); },
});

// ─── 2. Not (1 nokta: simge, üstüne gelince / seçilince sarılmış metin açılır) ─
function notEkNotSimgesiKutusu(x, y) {
  const { en, boy, ayak } = NOT_EK_NOT_BOY;
  return { x: x - en / 2, y: y - ayak - boy, w: en, h: boy + ayak };
}

cizim.turEkle("not", {
  ...NOT_EK_METIN_AYARLARI,
  metinVarsayilanlari: () => ({ hiza: "sol", renk: renkler().anaYazi }),
  ad: "Not",
  ikon: '<path d="M4.5 3.5h8l3 3v10h-11z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M12.5 3.5v3h3M7 9.5h6M7 12.5h4.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
  kategori: "notlar", sira: 98,
  ipucuEk: "Grafiğe tıkla · Üstüne gelince ya da seçilince metin açılır · Çift tık: düzenle",
  nokta: 1,
  varsayilanStil: { renk: "var(--m-uyari)" },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Not" },
    { alan: "metin", tip: "metin", ad: "Metin", yerTutucu: "Not metni", kisisel: true },
  ],
  ayarCubukta: false,
  ayarlar: notEkDuzenle,
  tutamakImleci: "move",
  tutamaklar: (c) => [tut(c, 0, 0)],
  ciz(ctx, c, boyut, secili, stil) {
    const x = xHesapla(c.n[0].t), y = yHesapla(c.n[0].p);
    if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) { notEkYerler.delete(c.id); return; }
    const { en, boy, ayak } = NOT_EK_NOT_BOY;
    const sx = x - en / 2, sy = y - ayak - boy, kivrim = 5;
    // Kıvrık köşeli küçük not simgesi
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + en - kivrim, sy);
    ctx.lineTo(sx + en, sy + kivrim);
    ctx.lineTo(sx + en, sy + boy);
    ctx.lineTo(x + 3.5, sy + boy);
    ctx.lineTo(x, y);
    ctx.lineTo(x - 3.5, sy + boy);
    ctx.lineTo(sx, sy + boy);
    ctx.closePath();
    ctx.fillStyle = stil.renk;
    ctx.fill();
    ctx.lineWidth = secili ? 1.5 : 1;
    ctx.strokeStyle = secili ? renkler().anaYazi : cizimRgba(zemineYazi(stil.renk), 0.35);
    ctx.stroke();
    // Köşe kıvrımı ve satır çizgileri
    const yaziR = zemineYazi(stil.renk);
    ctx.strokeStyle = cizimRgba(yaziR, 0.72);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx + en - kivrim, sy);
    ctx.lineTo(sx + en - kivrim, sy + kivrim);
    ctx.lineTo(sx + en, sy + kivrim);
    ctx.moveTo(sx + 5, sy + 7.5);
    ctx.lineTo(sx + en - 6, sy + 7.5);
    ctx.moveTo(sx + 5, sy + 11.5);
    ctx.lineTo(sx + en - 8, sy + 11.5);
    ctx.stroke();

    const acik = secili || c.id === cizim.uzerinde;
    const simgeKutu = notEkNotSimgesiKutusu(x, y);
    if (!acik) {
      notEkYerler.set(c.id, { kutu: simgeKutu });
      return;
    }
    const metin = notEkTemizMetin(stil) || "Not eklemek için çift tıkla";
    const sar = notEkSatirSar(ctx, metin, 200, stil);
    const w = Math.max(88, sar.enGenis + NOT_EK_DOLGU_X * 2);
    const h = sar.satirlar.length * sar.satirH + NOT_EK_DOLGU_Y * 2;
    let kx = x + en / 2 + 6;
    if (kx + w > boyut.width - 4) kx = x - en / 2 - 6 - w;
    kx = Math.max(4, Math.min(Math.max(4, boyut.width - w - 4), kx));
    let ky = sy;
    if (ky + h > boyut.height - 4) ky = Math.max(4, boyut.height - h - 4);
    ky = Math.max(4, ky);
    const kartStil = { renk: stil.renk, dolgu: renkler().zemin, dolguSaydamlik: 0.96, kalinlik: 1.2 };
    notEkKutuCiz(ctx, kx, ky, w, h, 4, kartStil, secili, 0.96);
    notEkMetinCiz(ctx, sar, kx, ky + NOT_EK_DOLGU_Y + 1, w, stil, renkler().anaYazi);
    notEkYerler.set(c.id, { kutu: simgeKutu, kart: { x: kx, y: ky, w, h } });
  },
  isabet(c, x, y) {
    const xx = xHesapla(c.n[0].t), yy = yHesapla(c.n[0].p);
    if (xx == null || yy == null || !Number.isFinite(xx) || !Number.isFinite(yy)) return null;
    if (notEkKutuda(notEkNotSimgesiKutusu(xx, yy), x, y, 3)) return "govde";
    const acik = c.id === cizim.secili || c.id === cizim.uzerinde;
    const yer = notEkYerler.get(c.id);
    if (acik && yer?.kart && notEkKutuda(yer.kart, x, y, 2)) return "govde";
    return null;
  },
  silinince(c) { notEkYerler.delete(c.id); },
});

// ─── 3. Fiyat notu (2 nokta: fiyat noktası, not kutusu) ──────────────────────
cizim.turEkle("fiyat-notu", {
  ...NOT_EK_METIN_AYARLARI,
  ad: "Fiyat notu",
  ikon: '<circle cx="4.5" cy="14.5" r="2" fill="currentColor"/><path d="M6 13l3.5-4.5" stroke="currentColor" stroke-width="1.3"/><rect x="8.5" y="3.5" width="9" height="7" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.35"/><path d="M10.5 6.8h5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
  kategori: "notlar", sira: 99,
  ipucuEk: "İki tık: fiyat noktası ve not kutusu · Çift tık: not",
  nokta: 2,
  varsayilanStil: {
    renk: "var(--m-gosterge-4)",
    dolgu: "var(--m-kutu)",
    dolguSaydamlik: 0.94,
    kalinlik: 1.5,
  },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Kenar" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" },
    { alan: "metin", tip: "metin", ad: "Not", yerTutucu: "Fiyat notu", kisisel: true },
  ],
  ayarCubukta: false,
  ayarlar: notEkDuzenle,
  tutamakImleci: "move",
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, stil) {
    const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p);
    const x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
    if (![x0, y0, x1, y1].every((v) => v != null && Number.isFinite(v))) { notEkYerler.delete(c.id); return; }
    const fiyatMetin = fiyatYaz(c.n[0].p);
    const notMetin = notEkTemizMetin(stil);
    const baslikFont = (stil.metinKalin == null ? "600 " : "") + cizimMetinFontu(stil);
    const satirH = Math.ceil((stil.metinBoyut ?? NOT_EK_YAZI_BOYUT) * 4 / 3);
    ctx.font = baslikFont;
    const baslikG = Math.ceil(ctx.measureText(fiyatMetin).width);
    const sar = notMetin ? notEkSatirSar(ctx, notMetin, 190, stil) : null;
    const icG = Math.max(baslikG, sar ? sar.enGenis : 0, 56);
    const w = icG + NOT_EK_DOLGU_X * 2;
    const h = NOT_EK_DOLGU_Y * 2 + satirH + (sar ? 5 + sar.satirlar.length * sar.satirH : 0);
    const kx = x1 - w / 2, ky = y1 - h / 2;
    const kes = notEkKenarKesisimi(x1, y1, w, h, x0, y0);
    ctx.setLineDash([]);
    ctx.lineWidth = Math.max(1, Number(stil.kalinlik) || 1.5) + (secili ? 1 : 0);
    ctx.strokeStyle = stil.renk;
    if (kes) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(kes.x, kes.y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x0, y0, 3, 0, Math.PI * 2);
    ctx.fillStyle = stil.renk;
    ctx.fill();
    const { op, dolgu } = notEkKutuCiz(ctx, kx, ky, w, h, 4, stil, secili, 0.94);
    const yaziR = notEkYaziRengi(dolgu, op);
    notEkMetinCiz(ctx, { font: baslikFont, satirH, satirlar: [fiyatMetin] },
      kx, ky + NOT_EK_DOLGU_Y + 1, w, stil, op >= 0.55 ? yaziR : stil.renk);
    if (sar) {
      const ay = cizimKeskinY(ky + NOT_EK_DOLGU_Y + satirH + 1, 1);
      ctx.strokeStyle = cizimRgba(stil.renk, 0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(kx + NOT_EK_DOLGU_X, ay);
      ctx.lineTo(kx + w - NOT_EK_DOLGU_X, ay);
      ctx.stroke();
      notEkMetinCiz(ctx, sar, kx, ky + NOT_EK_DOLGU_Y + satirH + 6, w, stil, yaziR);
    }
    notEkYerler.set(c.id, { kutu: { x: kx, y: ky, w, h }, uc: { x: x0, y: y0 }, hedef: { x: x1, y: y1 } });
  },
  isabet(c, x, y) {
    const yer = notEkYerler.get(c.id);
    if (yer) {
      if (notEkKutuda(yer.kutu, x, y)) return "govde";
      if (yer.uc && yer.hedef && notEkParcaUzaklik(x, y, yer.uc.x, yer.uc.y, yer.hedef.x, yer.hedef.y) <= YAKINLIK) return "govde";
      return null;
    }
    const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p), x1 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[1].p);
    if (![x0, y0, x1, y1].every((v) => v != null && Number.isFinite(v))) return null;
    return notEkParcaUzaklik(x, y, x0, y0, x1, y1) <= YAKINLIK ? "govde" : null;
  },
  silinince(c) { notEkYerler.delete(c.id); },
});

// ─── 4. Tabela (1 nokta: direğin dibi, üstte levha) ──────────────────────────
cizim.turEkle("tabela", {
  ...NOT_EK_METIN_AYARLARI,
  metinVarsayilanlari: (stil) => ({ ...NOT_EK_METIN_AYARLARI.metinVarsayilanlari(stil), hiza: "orta" }),
  ad: "Tabela",
  ikon: '<rect x="3" y="3.5" width="14" height="8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6 7.5h8M10 11.5v5.5M7.5 17h5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  kategori: "notlar", sira: 100,
  ipucuEk: "Grafiğe tıkla: direğin dibi tıkladığın yerde · Çift tık: metin",
  nokta: 1,
  varsayilanStil: {
    renk: "var(--m-cizim)",
    dolgu: "var(--m-kutu)",
    dolguSaydamlik: 0.94,
    kalinlik: 1.5,
  },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Kenar" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" },
    { alan: "metin", tip: "metin", ad: "Metin", yerTutucu: "Tabela metni", kisisel: true },
  ],
  ayarCubukta: false,
  ayarlar: notEkDuzenle,
  tutamakImleci: "move",
  tutamaklar: (c) => [tut(c, 0, 0)],
  ciz(ctx, c, boyut, secili, stil) {
    const x = xHesapla(c.n[0].t), y = yHesapla(c.n[0].p);
    if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) { notEkYerler.delete(c.id); return; }
    const metin = notEkTemizMetin(stil) || "Tabela";
    const sar = notEkSatirSar(ctx, metin, 180, stil);
    const w = Math.max(58, sar.enGenis + NOT_EK_DOLGU_X * 2);
    const h = sar.satirlar.length * sar.satirH + NOT_EK_DOLGU_Y * 2;
    const xx = cizimKeskinX(x, stil.kalinlik || 1.5);
    const tepe = y - NOT_EK_TABELA_DIREK;
    const kx = x - w / 2, ky = tepe - h;
    ctx.setLineDash([]);
    ctx.lineWidth = Math.max(1, Number(stil.kalinlik) || 1.5) + (secili ? 1 : 0);
    ctx.strokeStyle = stil.renk;
    ctx.beginPath();
    ctx.moveTo(xx, y);
    ctx.lineTo(xx, tepe);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(xx, y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = stil.renk;
    ctx.fill();
    const { op, dolgu } = notEkKutuCiz(ctx, kx, ky, w, h, 4, stil, secili, 0.94);
    notEkMetinCiz(ctx, sar, kx, ky + NOT_EK_DOLGU_Y + 1, w, stil, notEkYaziRengi(dolgu, op), "orta");
    notEkYerler.set(c.id, { kutu: { x: kx, y: ky, w, h }, direk: { x: xx, y0: tepe, y1: y } });
  },
  isabet(c, x, y) {
    const yer = notEkYerler.get(c.id);
    if (!yer) return null;
    if (notEkKutuda(yer.kutu, x, y)) return "govde";
    if (yer.direk && Math.abs(x - yer.direk.x) <= YAKINLIK && y >= yer.direk.y0 - 2 && y <= yer.direk.y1 + 4) return "govde";
    return null;
  },
  silinince(c) { notEkYerler.delete(c.id); },
});

// ─── 5. Simge (1 nokta: 12 özgün vektör işaret, emoji değil) ──────────────────
const NOT_EK_SIMGELER = [
  { kimlik: "onay", ad: "Onay", renk: "#26a69a" },
  { kimlik: "carpi", ad: "Çarpı", renk: "#ef5350" },
  { kimlik: "yildiz", ad: "Yıldız", renk: "#f5a524" },
  { kimlik: "unlem", ad: "Ünlem", renk: "#ff9800" },
  { kimlik: "soru", ad: "Soru", renk: "#5ea1f2" },
  { kimlik: "hedef", ad: "Hedef", renk: "#089981" },
  { kimlik: "bayrak", ad: "Bayrak", renk: "#d99a2b" },
  { kimlik: "ates", ad: "Ateş", renk: "#f23645" },
  { kimlik: "elmas", ad: "Elmas", renk: "#b48cf2" },
  { kimlik: "yukari", ad: "Yukarı", renk: "#26a69a" },
  { kimlik: "asagi", ad: "Aşağı", renk: "#e0393e" },
  { kimlik: "goz", ad: "Göz", renk: "#56c6dc" },
];

function notEkSimgeYaricap(stil) {
  const b = Number(stil?.boyut);
  if (Number.isFinite(b) && b >= 1 && b <= NOT_EK_SIMGE_YARICAP.length) {
    return NOT_EK_SIMGE_YARICAP[Math.round(b) - 1];
  }
  return NOT_EK_SIMGE_YARICAP[1];
}

// Normalize [-1, 1] uzayında özgün vektör simge çizimi.
function notEkSimgeCiz(ctx, kimlik, r, renk, secili) {
  const tur = NOT_EK_SIMGELER.some((s) => s.kimlik === kimlik) ? kimlik : "onay";
  const cizgiR = zemineYazi(renk);
  ctx.save();
  ctx.setLineDash([]);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (secili) {
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = masaRengi("vurgu");
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (tur === "onay") {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = renk; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.46 * r, 0.02 * r); ctx.lineTo(-0.14 * r, 0.34 * r); ctx.lineTo(0.48 * r, -0.32 * r);
    ctx.strokeStyle = cizgiR; ctx.lineWidth = Math.max(1.8, r * 0.22); ctx.stroke();
  } else if (tur === "carpi") {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = renk; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.38 * r, -0.38 * r); ctx.lineTo(0.38 * r, 0.38 * r);
    ctx.moveTo(0.38 * r, -0.38 * r); ctx.lineTo(-0.38 * r, 0.38 * r);
    ctx.strokeStyle = cizgiR; ctx.lineWidth = Math.max(1.8, r * 0.22); ctx.stroke();
  } else if (tur === "yildiz") {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r * 1.04 : r * 0.44;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fillStyle = renk; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = cizimRgba(cizgiR, 0.28); ctx.stroke();
  } else if (tur === "unlem") {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.96); ctx.lineTo(r * 0.95, r * 0.78); ctx.lineTo(-r * 0.95, r * 0.78);
    ctx.closePath(); ctx.fillStyle = renk; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -0.35 * r); ctx.lineTo(0, 0.22 * r);
    ctx.strokeStyle = cizgiR; ctx.lineWidth = Math.max(1.8, r * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0.5 * r, Math.max(1.2, r * 0.11), 0, Math.PI * 2);
    ctx.fillStyle = cizgiR; ctx.fill();
  } else if (tur === "soru") {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = renk; ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -0.22 * r, 0.28 * r, Math.PI * 1.05, Math.PI * 0.15, false);
    ctx.quadraticCurveTo(0.24 * r, 0.08 * r, 0, 0.2 * r);
    ctx.lineTo(0, 0.28 * r);
    ctx.strokeStyle = cizgiR; ctx.lineWidth = Math.max(1.8, r * 0.18); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0.54 * r, Math.max(1.2, r * 0.1), 0, Math.PI * 2);
    ctx.fillStyle = cizgiR; ctx.fill();
  } else if (tur === "hedef") {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = renk; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.strokeStyle = cizgiR; ctx.lineWidth = Math.max(1.5, r * 0.16); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = cizgiR; ctx.fill();
  } else if (tur === "bayrak") {
    ctx.beginPath(); ctx.moveTo(-0.48 * r, 0.88 * r); ctx.lineTo(-0.48 * r, -0.82 * r);
    ctx.strokeStyle = renk; ctx.lineWidth = Math.max(2, r * 0.18); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.44 * r, -0.78 * r);
    ctx.lineTo(0.76 * r, -0.46 * r);
    ctx.lineTo(0.42 * r, -0.1 * r);
    ctx.lineTo(0.76 * r, 0.22 * r);
    ctx.lineTo(-0.44 * r, 0.16 * r);
    ctx.closePath(); ctx.fillStyle = renk; ctx.fill();
  } else if (tur === "ates") {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(0.55 * r, -0.45 * r, 0.9 * r, -0.05 * r, 0.72 * r, 0.48 * r);
    ctx.bezierCurveTo(0.55 * r, 0.96 * r, -0.55 * r, 0.96 * r, -0.72 * r, 0.48 * r);
    ctx.bezierCurveTo(-0.9 * r, -0.05 * r, -0.45 * r, -0.32 * r, -0.18 * r, -0.6 * r);
    ctx.quadraticCurveTo(-0.08 * r, -0.76 * r, 0, -r);
    ctx.closePath(); ctx.fillStyle = renk; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -0.18 * r);
    ctx.quadraticCurveTo(0.38 * r, 0.2 * r, 0.26 * r, 0.52 * r);
    ctx.quadraticCurveTo(0, 0.78 * r, -0.26 * r, 0.52 * r);
    ctx.quadraticCurveTo(-0.38 * r, 0.2 * r, 0, -0.18 * r);
    ctx.closePath(); ctx.fillStyle = cizimRgba(cizgiR, 0.8); ctx.fill();
  } else if (tur === "elmas") {
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(0.82 * r, 0); ctx.lineTo(0, r); ctx.lineTo(-0.82 * r, 0);
    ctx.closePath(); ctx.fillStyle = renk; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.46 * r, -0.08 * r); ctx.lineTo(0, -0.62 * r); ctx.lineTo(0.46 * r, -0.08 * r);
    ctx.strokeStyle = cizimRgba(cizgiR, 0.45); ctx.lineWidth = Math.max(1, r * 0.12); ctx.stroke();
  } else if (tur === "yukari") {
    ctx.beginPath();
    ctx.moveTo(0, -0.92 * r); ctx.lineTo(0.88 * r, 0.04 * r); ctx.lineTo(0.34 * r, 0.04 * r);
    ctx.lineTo(0.34 * r, 0.9 * r); ctx.lineTo(-0.34 * r, 0.9 * r); ctx.lineTo(-0.34 * r, 0.04 * r);
    ctx.lineTo(-0.88 * r, 0.04 * r);
    ctx.closePath(); ctx.fillStyle = renk; ctx.fill();
  } else if (tur === "asagi") {
    ctx.beginPath();
    ctx.moveTo(0, 0.92 * r); ctx.lineTo(0.88 * r, -0.04 * r); ctx.lineTo(0.34 * r, -0.04 * r);
    ctx.lineTo(0.34 * r, -0.9 * r); ctx.lineTo(-0.34 * r, -0.9 * r); ctx.lineTo(-0.34 * r, -0.04 * r);
    ctx.lineTo(-0.88 * r, -0.04 * r);
    ctx.closePath(); ctx.fillStyle = renk; ctx.fill();
  } else if (tur === "goz") {
    ctx.beginPath();
    ctx.moveTo(-r * 1.02, 0);
    ctx.quadraticCurveTo(0, -r * 0.95, r * 1.02, 0);
    ctx.quadraticCurveTo(0, r * 0.95, -r * 1.02, 0);
    ctx.closePath(); ctx.fillStyle = renk; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = cizgiR; ctx.fill();
    ctx.beginPath(); ctx.arc(-r * 0.09, -r * 0.09, r * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = renk; ctx.fill();
  }
  ctx.restore();
}

// 20×20 viewBox içine giren (<svg> etiketi olmayan) hazır stil simgesi SVG içeriği.
function notEkSimgeIkon(kimlik, renk) {
  const ic = typeof zemineYazi === "function" ? zemineYazi(renk) : "#ffffff";
  const ikonlar = {
    onay: `<circle cx="10" cy="10" r="8" fill="${renk}"/><path d="M6.3 10.2L8.9 12.7L13.8 7.4" fill="none" stroke="${ic}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
    carpi: `<circle cx="10" cy="10" r="8" fill="${renk}"/><path d="M7 7L13 13M13 7L7 13" fill="none" stroke="${ic}" stroke-width="1.8" stroke-linecap="round"/>`,
    yildiz: `<polygon points="10,1.7 12.1,7.2 17.9,7.4 13.3,11.1 14.9,16.7 10,13.5 5.1,16.7 6.7,11.1 2.1,7.4 7.9,7.2" fill="${renk}" stroke="${ic}" stroke-opacity="0.28" stroke-width="0.9" stroke-linejoin="round"/>`,
    unlem: `<polygon points="10,2.3 17.6,16.2 2.4,16.2" fill="${renk}" stroke-linejoin="round"/><path d="M10 7.2V11.8" fill="none" stroke="${ic}" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14" r="1.2" fill="${ic}"/>`,
    soru: `<circle cx="10" cy="10" r="8" fill="${renk}"/><path d="M7.8 7.9A2.24 2.24 0 1 1 12 9.3Q11.9 10.6 10 11.6V12.2" fill="none" stroke="${ic}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="14.3" r="1.2" fill="${ic}"/>`,
    hedef: `<circle cx="10" cy="10" r="8" fill="${renk}"/><circle cx="10" cy="10" r="5" fill="none" stroke="${ic}" stroke-width="1.5"/><circle cx="10" cy="10" r="1.9" fill="${ic}"/>`,
    bayrak: `<path d="M6.2 17V3.4" fill="none" stroke="${renk}" stroke-width="1.8" stroke-linecap="round"/><polygon points="6.5,3.8 16.1,6.3 13.4,9.2 16.1,11.8 6.5,11.3" fill="${renk}"/>`,
    ates: `<path d="M10 2C14.4 6.4 17.2 9.6 15.8 13.8C14.4 17.7 5.6 17.7 4.2 13.8C2.8 9.6 6.4 7.4 8.6 5.2Q9.4 3.9 10 2Z" fill="${renk}"/><path d="M10 8.6Q13 11.6 12.1 14.2Q10 16.2 7.9 14.2Q7 11.6 10 8.6Z" fill="${ic}" fill-opacity="0.8"/>`,
    elmas: `<polygon points="10,2 16.6,10 10,18 3.4,10" fill="${renk}"/><path d="M6.3 9.4L10 5L13.7 9.4" fill="none" stroke="${ic}" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>`,
    yukari: `<polygon points="10,2.6 17,10.3 12.7,10.3 12.7,17.2 7.3,17.2 7.3,10.3 3,10.3" fill="${renk}"/>`,
    asagi: `<polygon points="10,17.4 17,9.7 12.7,9.7 12.7,2.8 7.3,2.8 7.3,9.7 3,9.7" fill="${renk}"/>`,
    goz: `<path d="M1.8 10Q10 2.4 18.2 10Q10 17.6 1.8 10Z" fill="${renk}"/><circle cx="10" cy="10" r="2.7" fill="${ic}"/><circle cx="9.3" cy="9.3" r="1" fill="${renk}"/>`,
  };
  return ikonlar[kimlik] || ikonlar.onay;
}

cizim.turEkle("simge", {
  ad: "Simge",
  ikon: '<path d="M10 2.8l2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  kategori: "notlar", sira: 101,
  ipucuEk: "Grafiğe tıkla · Çubuktan 12 vektör işaretten birini seç",
  nokta: 1,
  varsayilanStil: { simge: "onay", renk: "#26a69a", boyut: 2 },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Simge" },
    { alan: "boyut", tip: "kalinlik", ad: "Boyut" },
  ],
  hazirStiller: NOT_EK_SIMGELER.map(({ kimlik, ad, renk }) => ({ ad, ikon: notEkSimgeIkon(kimlik, renk), stil: { simge: kimlik, renk } })),
  tutamakImleci: "move",
  tutamaklar: (c) => [tut(c, 0, 0)],
  ciz(ctx, c, boyut, secili, stil) {
    const x = xHesapla(c.n[0].t), y = yHesapla(c.n[0].p);
    if (x == null || y == null || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const r = notEkSimgeYaricap(stil);
    ctx.save();
    ctx.translate(x, y);
    notEkSimgeCiz(ctx, stil.simge, r, stil.renk, secili);
    ctx.restore();
  },
  isabet(c, x, y) {
    const xx = xHesapla(c.n[0].t), yy = yHesapla(c.n[0].p);
    if (xx == null || yy == null || !Number.isFinite(xx) || !Number.isFinite(yy)) return null;
    const r = notEkSimgeYaricap(cizimStili(c));
    return Math.hypot(x - xx, y - yy) <= r + 4 ? "govde" : null;
  },
});

modulHazir("not-ek");
