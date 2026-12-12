"use strict";

// Barbarians Key Levels (Tur 46). js/gosterge/cekirdek.js'ten sonra yüklenir.
//
// Kaptan'ın (Heisenberg / Barbarians) TradingView'deki "Barbarians Key Levels" (eski adı BarbarLevels) göstergesinin
// kripto ve forex uyumlu uygulaması:
//   - 4H:        4H O, P4H H, P4H L, P4H EQ       (yalnız 4h altı dilimler)
//   - Günlük:    DO, PDH, PDL, PD EQ              (yalnız 1D altı dilimler)
//   - Pazartesi: MDay H, MDay L, MDay EQ          (Monday Range, yalnız 1D ve altı)
//                MDay Ex1+ / Ex1- (±0.5R), MDay Ex2+ / Ex2- (±1.0R)
//   - Haftalık:  WO, PWH, PWL, PW EQ              (yalnız 1W altı dilimler)
//   - Aylık:     MO, PMH, PML, PM EQ              (tüm dilimler)
//   - Çeyreklik: QO, PQH, PQL, PQ EQ              (tüm dilimler)
//   - Yıllık:    YO, PYH, PYL, PY EQ              (tüm dilimler)
//   - FX Seans:  Asya 19:00–00:00, Londra 03:00–08:00, NY 08:00–13:00 (New York saati, yalnız 1h ve altı)
//
// Tüm zaman dönemleri grafiğin saatinde (kripto UTC, forex NY+7) hizalanır; FX seans kutuları nydenGrafik ile
// New York saatinden grafik saatine çevrilir.
// Geleceği gizleme: tüm hesaplar yalnızca 0..durum.i aralığındaki açılmış mumlara bakar.

const BKL_KIMLIK = "barbar-levels";
const BKL_SAAT = 3600;
const BKL_GUN = 86400;
const BKL_HAFTA = 7 * BKL_GUN;
const BKL_SEANS_EN_BUYUK_ZD = 3600;
const BKL_SEANS_EN_COK_GUN = 400;

const BKL_VARSAYILAN = {
  d4h: false,
  gun: true,
  pazartesi: true,
  pazartesiExt: false,
  hafta: true,
  ay: true,
  ceyrek: false,
  yil: true,
  oncekiHL: true,
  eq: true,
  seans: false,
};

// [anahtar, menü adı, açılış etiketi, önceki ön eki, Masa rengi, dönem süresi (sn, 0=takvim), maksZd (<= için)]
const BKL_DONEMLER = [
  ["d4h", "4H", "4H O", "P4H", "yazi2", 4 * BKL_SAAT, 4 * BKL_SAAT - 1, "4h altı"],
  ["gun", "Günlük", "DO", "PD", "gosterge-1", BKL_GUN, BKL_GUN - 1, "1D altı"],
  ["hafta", "Haftalık", "WO", "PW", "gosterge-2", BKL_HAFTA, BKL_HAFTA - 1, "1W altı"],
  ["ay", "Aylık", "MO", "PM", "gosterge-3", 0, Infinity, ""],
  ["ceyrek", "Çeyreklik", "QO", "PQ", "gosterge-4", 0, Infinity, ""],
  ["yil", "Yıllık", "YO", "PY", "zarar", 0, Infinity, ""],
];

// [anahtar, ad, NY başlangıcı (dk), süre (dk), Masa rengi]
const BKL_SEANS_BOLGELER = [
  ["asya", "Asya", 19 * 60, 300, "gosterge-1"],
  ["londra", "Londra", 3 * 60, 300, "gosterge-4"],
  ["ny", "New York", 8 * 60, 300, "uyari"],
];

const BKL_AYAR_ANAHTARLARI = Object.keys(BKL_VARSAYILAN);

function bklAyar() {
  const a = ayar.barbarLevels && typeof ayar.barbarLevels === "object" ? ayar.barbarLevels : {};
  const s = { ...BKL_VARSAYILAN };
  for (const k of BKL_AYAR_ANAHTARLARI) if (typeof a[k] === "boolean") s[k] = a[k];
  return s;
}

function bklAyarYaz(degisiklik) {
  ayar.barbarLevels = { ...bklAyar(), ...degisiklik };
  ayarKaydet();
  bklOnbellek.temizle();
  bklKatmani.guncelle();
  bklBilgiYaz();
}

// ─── Saf dönem ve seviye hesabı ──────────────────────────────────────────────
// Verilen grafik zamanı t için içinde bulunduğu dönemin başlangıç zamanını (sn) döndürür.
function bklDonemBasi(tur, t) {
  if (tur === "d4h") return Math.floor(t / (4 * BKL_SAAT)) * (4 * BKL_SAAT);
  if (tur === "gun") return Math.floor(t / BKL_GUN) * BKL_GUN;
  if (tur === "hafta") {
    const g = Math.floor(t / BKL_GUN);
    const pzt = g - (((g + 3) % 7) + 7) % 7;
    return pzt * BKL_GUN;
  }
  const d = new Date(t * 1000);
  const y = d.getUTCFullYear();
  const ay = d.getUTCMonth();
  if (tur === "ay") return Date.UTC(y, ay, 1) / 1000;
  if (tur === "ceyrek") return Date.UTC(y, Math.floor(ay / 3) * 3, 1) / 1000;
  if (tur === "yil") return Date.UTC(y, 0, 1) / 1000;
  return null;
}

// Verilen dönem başlangıcından (bas) bir önceki dönemin başlangıç zamanını (sn) döndürür.
function bklOncekiDonemBasi(tur, bas) {
  if (tur === "d4h") return bas - 4 * BKL_SAAT;
  if (tur === "gun") return bas - BKL_GUN;
  if (tur === "hafta") return bas - BKL_HAFTA;
  const d = new Date(bas * 1000);
  const y = d.getUTCFullYear();
  const ay = d.getUTCMonth();
  if (tur === "ay") return (ay === 0 ? Date.UTC(y - 1, 11, 1) : Date.UTC(y, ay - 1, 1)) / 1000;
  if (tur === "ceyrek") {
    const m = ay - 3;
    return (m < 0 ? Date.UTC(y - 1, m + 12, 1) : Date.UTC(y, m, 1)) / 1000;
  }
  if (tur === "yil") return Date.UTC(y - 1, 0, 1) / 1000;
  return null;
}

// Dizinin [0, ustSinir) aralığında zamanı t'den küçük olmayan ilk mumun indeksi (ikili arama).
function bklIlkMum(m, t, ustSinir = m.length) {
  let lo = 0, hi = ustSinir;
  while (lo < hi) {
    const o = (lo + hi) >> 1;
    if (m[o][0] < t) lo = o + 1;
    else hi = o;
  }
  return lo;
}

// Saf seviye hesabı: yalnızca mumlar[0..sonIndeks] aralığını okur.
// Dönüş: [{ tur, tip ("acilis"|"onceki"|"eq"|"mday"|"ext"), etiket, fiyat, basIndeks, renk, kalinlik, cizgi, eksen }]
function bklSeviyeHesapla(mumlar, sonIndeks, zd, a) {
  if (!mumlar || sonIndeks < 0 || sonIndeks >= mumlar.length) return [];
  const zdSure = ZD[zd];
  if (!zdSure) return [];
  const ust = sonIndeks + 1;
  const sonZaman = mumlar[sonIndeks][0];
  const seviyeler = [];

  for (const [tur, , acilisEtiket, oncekiOnEk, renk, , maksZd] of BKL_DONEMLER) {
    if (!a[tur] || zdSure > maksZd) continue;
    const basZaman = bklDonemBasi(tur, sonZaman);
    const mevcutBas = bklIlkMum(mumlar, basZaman, ust);
    if (mevcutBas > sonIndeks) continue;

    seviyeler.push({
      tur,
      tip: "acilis",
      etiket: acilisEtiket,
      fiyat: mumlar[mevcutBas][1],
      basIndeks: mevcutBas,
      renk,
      kalinlik: tur === "yil" ? 2 : 1.5,
      cizgi: "duz",
      eksen: true,
    });

    if ((a.oncekiHL || a.eq) && mevcutBas > 0) {
      const oBasZaman = bklOncekiDonemBasi(tur, basZaman);
      const oBas = bklIlkMum(mumlar, oBasZaman, mevcutBas);
      const oSon = mevcutBas - 1;
      if (oBas <= oSon && mumlar[oBas][0] >= oBasZaman && mumlar[oBas][0] < basZaman) {
        let yuksek = -Infinity, dusuk = Infinity;
        for (let j = oBas; j <= oSon; j++) {
          if (mumlar[j][2] > yuksek) yuksek = mumlar[j][2];
          if (mumlar[j][3] < dusuk) dusuk = mumlar[j][3];
        }
        if (Number.isFinite(yuksek) && Number.isFinite(dusuk)) {
          if (a.oncekiHL) {
            seviyeler.push({
              tur,
              tip: "onceki",
              etiket: `${oncekiOnEk}H`,
              fiyat: yuksek,
              basIndeks: mevcutBas,
              renk,
              kalinlik: 1,
              cizgi: "kesik",
              eksen: false,
            });
            seviyeler.push({
              tur,
              tip: "onceki",
              etiket: `${oncekiOnEk}L`,
              fiyat: dusuk,
              basIndeks: mevcutBas,
              renk,
              kalinlik: 1,
              cizgi: "kesik",
              eksen: false,
            });
          }
          if (a.eq) {
            seviyeler.push({
              tur,
              tip: "eq",
              etiket: `${oncekiOnEk} EQ`,
              fiyat: (yuksek + dusuk) / 2,
              basIndeks: mevcutBas,
              renk,
              kalinlik: 1,
              cizgi: "nokta",
              eksen: false,
            });
          }
        }
      }
    }
  }

  // Monday Range: mevcut haftanın Pazartesi günü [pztBas, pztBas + BKL_GUN)
  if (a.pazartesi && zdSure <= BKL_GUN) {
    const pztBas = bklDonemBasi("hafta", sonZaman);
    const pztSonZaman = pztBas + BKL_GUN;
    const pztIlk = bklIlkMum(mumlar, pztBas, ust);
    const pztSon = bklIlkMum(mumlar, pztSonZaman, ust) - 1;
    if (pztIlk <= pztSon && pztIlk <= sonIndeks && mumlar[pztIlk][0] >= pztBas && mumlar[pztIlk][0] < pztSonZaman) {
      let yuksek = -Infinity, dusuk = Infinity;
      for (let j = pztIlk; j <= pztSon; j++) {
        if (mumlar[j][2] > yuksek) yuksek = mumlar[j][2];
        if (mumlar[j][3] < dusuk) dusuk = mumlar[j][3];
      }
      if (Number.isFinite(yuksek) && Number.isFinite(dusuk)) {
        const renk = "uyari";
        seviyeler.push({
          tur: "pazartesi",
          tip: "mday",
          etiket: "MDay H",
          fiyat: yuksek,
          basIndeks: pztIlk,
          renk,
          kalinlik: 1.5,
          cizgi: "duz",
          eksen: true,
        });
        seviyeler.push({
          tur: "pazartesi",
          tip: "mday",
          etiket: "MDay L",
          fiyat: dusuk,
          basIndeks: pztIlk,
          renk,
          kalinlik: 1.5,
          cizgi: "duz",
          eksen: true,
        });
        seviyeler.push({
          tur: "pazartesi",
          tip: "eq",
          etiket: "MDay EQ",
          fiyat: (yuksek + dusuk) / 2,
          basIndeks: pztIlk,
          renk,
          kalinlik: 1,
          cizgi: "nokta",
          eksen: false,
        });
        if (a.pazartesiExt) {
          const aralik = yuksek - dusuk;
          for (const [etiket, fiyat] of [
            ["MDay Ex1+", yuksek + 0.5 * aralik],
            ["MDay Ex1-", dusuk - 0.5 * aralik],
            ["MDay Ex2+", yuksek + aralik],
            ["MDay Ex2-", dusuk - aralik],
          ]) {
            seviyeler.push({
              tur: "pazartesi",
              tip: "ext",
              etiket,
              fiyat,
              basIndeks: pztIlk,
              renk,
              kalinlik: 1,
              cizgi: "nokta",
              eksen: false,
            });
          }
        }
      }
    }
  }

  return seviyeler;
}

// ─── Önbellekli hesap ve FX seans kutuları ────────────────────────────────────
const bklOnbellek = {
  mumlar: null,
  sonIndeks: -1,
  zd: "",
  parite: "",
  sonT: null,
  sonO: null,
  sonH: null,
  sonL: null,
  ayarStr: "",
  seviyeler: [],
  temizle() {
    this.mumlar = null;
    this.sonIndeks = -1;
  },
};

function bklHesap() {
  if (!durum.mumlar || !durum.mumlar.length || durum.i < 0) return [];
  const m = durum.mumlar, i = Math.min(durum.i, m.length - 1);
  const son = m[i], a = bklAyar(), ayarStr = JSON.stringify(a);
  if (
    bklOnbellek.mumlar === m &&
    bklOnbellek.sonIndeks === i &&
    bklOnbellek.zd === durum.zd &&
    bklOnbellek.parite === durum.parite &&
    bklOnbellek.sonT === son[0] &&
    bklOnbellek.sonO === son[1] &&
    bklOnbellek.sonH === son[2] &&
    bklOnbellek.sonL === son[3] &&
    bklOnbellek.ayarStr === ayarStr
  ) {
    return bklOnbellek.seviyeler;
  }
  const seviyeler = bklSeviyeHesapla(m, i, durum.zd, a);
  bklOnbellek.mumlar = m;
  bklOnbellek.sonIndeks = i;
  bklOnbellek.zd = durum.zd;
  bklOnbellek.parite = durum.parite;
  bklOnbellek.sonT = son[0];
  bklOnbellek.sonO = son[1];
  bklOnbellek.sonH = son[2];
  bklOnbellek.sonL = son[3];
  bklOnbellek.ayarStr = ayarStr;
  bklOnbellek.seviyeler = seviyeler;
  return seviyeler;
}

// Görünen aralıktaki FX seans kutuları (yalnız 0..durum.i ve <= 1h).
function bklSeansAraliklari() {
  const a = bklAyar();
  if (!a.seans || !durum.mumlar || !(ZD[durum.zd] <= BKL_SEANS_EN_BUYUK_ZD)) return [];
  const r = gorunenDizi();
  if (!r) return [];
  const m = durum.mumlar, p = durum.parite, i = Math.min(durum.i, m.length - 1);
  const bas = Math.max(0, Math.floor(r.from)), son = Math.min(i, Math.ceil(r.to));
  if (bas > son) return [];
  const nyBas = Math.floor(nySaati(p, m[bas][0]) / BKL_GUN) - 1;
  const nySon = Math.floor(nySaati(p, m[son][0]) / BKL_GUN);
  if (nySon - nyBas > BKL_SEANS_EN_COK_GUN) return [];
  const ust = i + 1;
  const sonuc = [];
  for (let gun = nyBas; gun <= nySon; gun++) {
    for (const bolge of BKL_SEANS_BOLGELER) {
      const t0 = nydenGrafik(p, gun * BKL_GUN + bolge[2] * 60);
      const t1 = t0 + bolge[3] * 60;
      const ja = bklIlkMum(m, t0, ust);
      const jb = Math.min(bklIlkMum(m, t1, ust) - 1, i);
      if (ja > jb || ja > son || jb < bas) continue;
      let yuksek = -Infinity, dusuk = Infinity;
      for (let j = ja; j <= jb; j++) {
        if (m[j][2] > yuksek) yuksek = m[j][2];
        if (m[j][3] < dusuk) dusuk = m[j][3];
      }
      sonuc.push({ bolge, ja, jb, yuksek, dusuk });
    }
  }
  return sonuc;
}

// ─── Çizim ───────────────────────────────────────────────────────────────────
function bklCiz(ctx, boyut) {
  if (!gosterge.acik(BKL_KIMLIK) || !durum.mumlar) return;
  const y = (f) => {
    const v = mumSerisi.priceToCoordinate(f);
    return v == null ? null : Math.round(v) + 0.5;
  };
  ctx.font = "11px system-ui, sans-serif";

  // Önce varsa FX seans kutuları (arka plan).
  for (const z of bklSeansAraliklari()) {
    const x0 = diziX(z.ja - 0.5), x1 = diziX(z.jb + 0.5), yu = y(z.yuksek), yd = y(z.dusuk);
    if (x0 == null || x1 == null || yu == null || yd == null || x1 < 0 || x0 > boyut.width) continue;
    const renk = masaRengi(z.bolge[4]);
    const sx0 = Math.round(x0) + 0.5, sx1 = Math.round(x1) - 0.5;
    ctx.strokeStyle = renk;
    ctx.fillStyle = renk;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.08;
    ctx.fillRect(sx0, yu, sx1 - sx0, yd - yu);
    ctx.globalAlpha = 0.45;
    ctx.strokeRect(sx0, yu, sx1 - sx0, Math.max(0, yd - yu));
    if (x1 - x0 > 24) {
      ctx.globalAlpha = 0.85;
      ctx.textBaseline = "bottom";
      ctx.textAlign = "left";
      ctx.save();
      const ty = Math.max(14, yu - 3);
      ctx.beginPath(); ctx.rect(x0, ty - 14, Math.max(x1 - x0, 90), 15); ctx.clip();
      ctx.fillText(z.bolge[1], x0 + 2, ty);
      ctx.restore();
    }
  }

  // Seviye çizgileri.
  const etiketler = [];
  for (const s of bklHesap()) {
    const yy = y(s.fiyat);
    if (yy == null || yy < -20 || yy > boyut.height + 20) continue;
    const x0 = diziX(s.basIndeks - 0.5);
    const sx = x0 == null ? 0 : Math.max(0, Math.round(x0) + 0.5);
    if (sx > boyut.width) continue;
    const renk = masaRengi(s.renk);
    ctx.strokeStyle = renk;
    ctx.lineWidth = s.kalinlik;
    ctx.globalAlpha = s.tip === "acilis" || s.tip === "mday" ? 0.92 : 0.72;
    if (s.cizgi === "kesik") ctx.setLineDash([4, 3]);
    else if (s.cizgi === "nokta") ctx.setLineDash([2, 3]);
    else ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(sx, yy);
    ctx.lineTo(boyut.width, yy);
    ctx.stroke();
    etiketler.push({ yy, etiket: s.etiket, renk });
  }
  ctx.setLineDash([]);

  // Sağ kenarda etiketler: ≤ 12 px yakınlıktakiler "YO / MO" şeklinde birleştirilir.
  etiketler.sort((a, b) => a.yy - b.yy);
  const gruplar = [];
  for (const e of etiketler) {
    const son = gruplar[gruplar.length - 1];
    if (son && e.yy - son.yy <= 12) {
      son.adlar.push(e.etiket);
    } else {
      gruplar.push({ yy: e.yy, renk: e.renk, adlar: [e.etiket] });
    }
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.globalAlpha = 0.95;
  for (const g of gruplar) {
    ctx.fillStyle = g.renk;
    const ty = g.yy < 16 ? g.yy + 13 : g.yy - 2;
    ctx.fillText(g.adlar.join(" / "), boyut.width - 4, ty);
  }
  ctx.textAlign = "left";
  ctx.globalAlpha = 1;
}

function bklEksenEtiketleri() {
  if (!gosterge.acik(BKL_KIMLIK) || !durum.mumlar) return [];
  const sonuc = [];
  for (const s of bklHesap()) {
    if (!s.eksen) continue;
    const renk = () => masaRengi(s.renk);
    sonuc.push({
      coordinate: () => mumSerisi.priceToCoordinate(s.fiyat) ?? -100,
      text: () => `${s.etiket} ${fiyatBicimle(s.fiyat)}`,
      textColor: () => zemineYazi(renk()),
      backColor: () => renk(),
      visible: () => true,
      tickVisible: () => true,
    });
  }
  return sonuc;
}

const bklKatmani = {
  guncelle: () => {},
  attached({ requestUpdate }) { this.guncelle = requestUpdate; },
  detached() {},
  updateAllViews() {},
  paneViews() {
    return [{
      zOrder: () => "bottom",
      renderer: () => ({
        draw(hedef) {
          hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
            ctx.save();
            try { bklCiz(ctx, mediaSize); } catch (e) { hataBildir(BKL_KIMLIK, e); }
            ctx.restore();
          });
        },
      }),
    }];
  },
  priceAxisViews() {
    try { return bklEksenEtiketleri(); } catch (e) { hataBildir(BKL_KIMLIK, e); return []; }
  },
};
mumSerisi.attachPrimitive(bklKatmani);

// ─── Menü ve kayıt ───────────────────────────────────────────────────────────
function bklBilgiYaz() {
  const el = document.querySelector("#bkl-bilgi");
  if (!el) return;
  let metin;
  if (!gosterge.acik(BKL_KIMLIK)) {
    metin = "Kapalı";
  } else {
    const a = bklAyar(), zdSure = ZD[durum.zd] || 0;
    const parcalar = [`Saatler grafikte (${pariteSaatAdi(durum.parite)})`];
    const gizli = [];
    for (const [k, ad, , , , , maksZd] of BKL_DONEMLER) {
      if (a[k] && zdSure > maksZd) gizli.push(ad);
    }
    if (a.pazartesi && zdSure > BKL_GUN) gizli.push("Monday");
    if (a.seans && zdSure > BKL_SEANS_EN_BUYUK_ZD) gizli.push("Seans");
    if (gizli.length) parcalar.push(`${gizli.join(", ")} ${durum.zd}'de çizilmez`);
    metin = parcalar.join(" · ");
  }
  if (el.textContent !== metin) el.textContent = metin;
}

const BKL_MENU_SATIRLARI = [
  ["d4h", "4H (4H O · P4H H/L)", "yazi2", "4h altı"],
  ["gun", "Günlük (DO · PDH/PDL)", "gosterge-1", "1D altı"],
  ["pazartesi", "Monday Range (MDay H/L/EQ)", "uyari", "1D ve altı"],
  ["pazartesiExt", "Monday uzantıları (Ex1 / Ex2)", "uyari", "±0.5R, ±1.0R", true],
  ["hafta", "Haftalık (WO · PWH/PWL)", "gosterge-2", "1W altı"],
  ["ay", "Aylık (MO · PMH/PML)", "gosterge-3", ""],
  ["ceyrek", "Çeyreklik (QO · PQH/PQL)", "gosterge-4", ""],
  ["yil", "Yıllık (YO · PYH/PYL)", "zarar", ""],
];

gosterge.ekle({
  kimlik: BKL_KIMLIK,
  ad: "Barbarians Key Levels",
  kod: "BKL",
  tur: "seans",
  sira: 720,
  varsayilanAcik: false,
  ozet: () => {
    const a = bklAyar();
    const adlar = [["d4h", "4H"], ["gun", "D"], ["pazartesi", "Mon"], ["hafta", "W"], ["ay", "M"], ["ceyrek", "Q"], ["yil", "Y"]]
      .filter(([k]) => a[k])
      .map(([, kisa]) => kisa);
    if (a.seans) adlar.push("Seans");
    return adlar.join(" · ") || "Boş";
  },
  kur() { bklOnbellek.temizle(); bklKatmani.guncelle(); bklBilgiYaz(); },
  pencere() { bklKatmani.guncelle(); },
  mum() { bklKatmani.guncelle(); },
  sonMum() { bklKatmani.guncelle(); },
  tema() { bklKatmani.guncelle(); },
  menu(kap) {
    kap.innerHTML = `<div class="gosterge-bas">
        ${gosterge.anahtar(BKL_KIMLIK, "var(--m-uyari)", "Barbarians Key Levels")}
        <span class="gosterge-not">Kilit seviyeler</span>
      </div>
      ${BKL_MENU_SATIRLARI.map(([k, ad, renk, not, kesik]) => `<label class="onay-kap"><input data-bkl="${k}" type="checkbox" class="onay-kutu">
        <span class="hp-cizgi${kesik ? " hp-kesik" : ""}" style="border-color:var(--m-${renk})"></span>${ad}${not ? ` <span class="gosterge-not">${not}</span>` : ""}</label>`).join("")}
      <label class="onay-kap"><input data-bkl="oncekiHL" type="checkbox" class="onay-kutu">
        <span class="hp-cizgi hp-kesik" style="border-color:var(--m-yazi2)"></span>Önceki dönem High / Low</label>
      <label class="onay-kap"><input data-bkl="eq" type="checkbox" class="onay-kutu">
        <span class="hp-cizgi hp-kesik" style="border-color:var(--m-yazi2)"></span>Önceki dönem 0.5 EQ</label>
      <label class="onay-kap"><input data-bkl="seans" type="checkbox" class="onay-kutu">
        <span class="hp-cizgi" style="border-color:var(--m-gosterge-4)"></span>FX Seansları <span class="gosterge-not">Asya · Londra · NY (1h ve altı)</span></label>
      <p id="bkl-bilgi" class="gosterge-not"></p>`;
    for (const el of kap.querySelectorAll("[data-bkl]")) {
      dinle(el, "change", (e) => bklAyarYaz({ [e.target.dataset.bkl]: e.target.checked }), BKL_KIMLIK);
    }
  },
  menuYaz() {
    const a = bklAyar();
    for (const el of document.querySelectorAll("[data-bkl]")) el.checked = !!a[el.dataset.bkl];
    bklBilgiYaz();
  },
});

grafik.timeScale().subscribeVisibleLogicalRangeChange(guvenli(BKL_KIMLIK, () => {
  if (gosterge.acik(BKL_KIMLIK)) bklKatmani.guncelle();
}));

modulHazir("barbar-levels");
