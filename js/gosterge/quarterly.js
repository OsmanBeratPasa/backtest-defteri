"use strict";

// Quarterly Theory (Tur 34). js/gosterge/cekirdek.js'ten sonra yüklenir.
//
// Quarterly Theory zamanı dörtlü döngülere böler; her döngü dört çeyrektir (Q1–Q4) ve aynı kalıp her ölçekte tekrar eder:
//   90 dk seans   bir seans (6 saat) = 4 × 90 dk          True Session Open (TSO): 19:30 · 01:30 · 07:30 · 13:30
//   Gün           18:00 → 18:00 = 4 × 6 saat              True Day Open (TDO): 00:00
//                 Q1 Asya 18–00 · Q2 Londra 00–06 · Q3 NY AM 06–12 · Q4 NY PM 12–18
//   Hafta         Pzt · Salı · Çrş · Prş (Cuma döngü dışı) True Week Open (TWO): Salı'nın açılışı = Pzt 18:00
//   Ay            ayın 1.–4. haftası (Pazartesiden)        True Month Open (TMO): ayın 2. Pazartesisinin açılışı
//   Yıl           Oca–Mar · Nis–Haz · Tem–Eyl · Eki–Ara     True Year Open (TYO): Nisan'ın ilk Pazartesisinin açılışı
// Saatler hep New York saatidir (yaz saati dahil); grafiğin saatine ortak.js'teki nydenGrafik ile çevrilir (killzone gibi).
// Gün 18:00'de açılır: bir günün açılışı bir önceki akşam 18:00'dir (Salı'nın açılışı Pzt 18:00).
// True Open = döngünün Q2'sinin açılış fiyatı; döngü bitene kadar yatay çizgi. Üstü premium, altı discount.
//
// Grafikte (Tur 36 tasarımı): seçilen döngünün çeyrekleri dolgusuz; her çeyreğin başında ince kesik dikey ayraç (Q2'ninki
// daha belirgin: True Open anı), altta çeyreğin adı. Seçilen True Open'lar düz çizgi, sağ ucunda adı, fiyat ekseninde
// renkli etiket. İsteğe bağlı: Q1'in yüksek/düşüğü Q2–Q4 boyunca kesik çizgi (sweep'in arandığı ekstremler).
// Tur 37 (Osman: "geçmiş seansların çizgileri görünmesin, yalnız mevcut"): True Open ve Q1 çizgileri yalnız sürmekte
// olan döngünün; geçmiş döngülerinki hesaplanır (qtHesap, testler) ama çizilmez. Sunumdaki gibi: o günün TDO'su Q2'de
// (00:00) belirir, döngü bitince (18:00) kalkar; Q1'de (Asya) henüz TDO yoktur.
//
// Geleceği gizleme: yalnız açılmış mumlar (0..durum.i). Henüz açılmamış çeyrek çizilmez, bantlar ve çizgiler açılmış son
// mumda biter. True Open fiyatı, Q2'nin açıldığı mum açıldıktan sonra görünür.
//
// Fiyat: grafiğin bir mumu tam Q2 anında açılıyorsa onun açılışı. Açılmıyorsa (ör. kriptoda 4h grafikte NY 00:00, kışın
// 05:00 UTC'ye düşer) 15m verisinden o anda açılan mumun açılışı alınır; 15m bellekte yoksa istenir, gelince çizilir.
// O da yoksa (canlı mod, verinin 15m'den eski kısmı) çizgi çizilmez: yanlış fiyat göstermektense hiç göstermemek.
//
// Bir döngü, çeyreği en az iki mum tutan dilimlerde çizilir (90 dk seans 15m/30m'de, gün 2h'e kadar, hafta 12h'e kadar,
// ay 1D'ye kadar, yıl her dilimde). Daha kaba dilimde çeyrek bir mumun içine düşer, anlamını yitirir.

const QT_KIMLIK = "quarterly";
const QT_SA = 3600, QT_GUN = 86400, QT_AKSAM = 6 * QT_SA; // gün 18:00'de açılır: gece yarısından 6 saat önce

// [anahtar, menüdeki ad, bir çeyreğin yaklaşık süresi (sn), çeyrek adları]
const QT_DONGULER = [
  ["seans", "90 dk", 5400, ["Q1", "Q2", "Q3", "Q4"]],
  ["gun", "Gün", 6 * QT_SA, ["Q1 Asya", "Q2 Londra", "Q3 NY AM", "Q4 NY PM"]],
  ["hafta", "Hafta", QT_GUN, ["Q1 Pzt", "Q2 Salı", "Q3 Çrş", "Q4 Prş"]],
  ["ay", "Ay", 7 * QT_GUN, ["Q1 1. hafta", "Q2 2. hafta", "Q3 3. hafta", "Q4 4. hafta"]],
  ["yil", "Yıl", 91 * QT_GUN, ["Q1 Oca–Mar", "Q2 Nis–Haz", "Q3 Tem–Eyl", "Q4 Eki–Ara"]],
];
const qtDongusu = (k) => QT_DONGULER.find((d) => d[0] === k) || null;

// [anahtar, kısa ad, döngü, Masa rengi, menüdeki açıklama]
const QT_ACILISLAR = [
  ["tso", "TSO", "seans", "gosterge-1", "90 dk seansın Q2'si · 19:30 01:30 07:30 13:30"],
  ["tdo", "TDO", "gun", "uyari", "Günün Q2'si · 00:00"],
  ["two", "TWO", "hafta", "gosterge-2", "Haftanın Q2'si · Salı açılışı (Pzt 18:00)"],
  ["tmo", "TMO", "ay", "gosterge-3", "Ayın Q2'si · 2. Pazartesi açılışı"],
  ["tyo", "TYO", "yil", "gosterge-4", "Yılın Q2'si · Nisan'ın ilk Pazartesisi"],
];

// Bant seçenekleri; "oto" dilime göre seçer.
const QT_BANTLAR = [["oto", "Otomatik (dilime göre)"], ["seans", "90 dk seans"], ["gun", "Gün"], ["hafta", "Hafta"], ["ay", "Ay"], ["yil", "Yıl"], ["yok", "Kapalı"]];
const QT_VARSAYILAN = { bant: "oto", tso: false, tdo: true, two: true, tmo: false, tyo: false, q1: false };
const QT_EN_COK_DONGU = 600; // ekranda bundan çok döngü varsa o katman çizilmez: bantlar/çizgiler zaten okunmaz
const QT_INCE_ZD = "15m";

function qtAyar() {
  const a = ayar.quarterly && typeof ayar.quarterly === "object" ? ayar.quarterly : {};
  const s = { ...QT_VARSAYILAN };
  if (QT_BANTLAR.some(([k]) => k === a.bant)) s.bant = a.bant;
  for (const k of ["tso", "tdo", "two", "tmo", "tyo", "q1"]) if (typeof a[k] === "boolean") s[k] = a[k];
  return s;
}
function qtAyarYaz(degisiklik) {
  ayar.quarterly = { ...qtAyar(), ...degisiklik };
  ayarKaydet();
  qtKatmani.guncelle();
  qtBilgiYaz();
}

// ─── Saf hesap: döngüler (NY saatiyle, saniye) ──────────────────────────────
// "NY saniyesi": New York duvar saatini UTC'ymiş gibi sayan zaman (nySaati'nin döndürdüğü). Gün numarası
// floor(ny / 86400); 1970-01-01 Perşembe olduğundan haftanın günü (gun + 4) % 7 (0 = Pazar).
const qtHaftaGunu = (gun) => (((gun + 4) % 7) + 7) % 7;
// Ayın (y, ay: 0–11) ilk Pazartesisinin gün numarası.
function qtIlkPazartesi(y, ay) {
  const g = Date.UTC(y, ay, 1) / 1000 / QT_GUN;
  return g + ((1 - qtHaftaGunu(g) + 7) % 7);
}
// Gün numarasının işlem günü açılışı (bir önceki akşam 18:00).
const qtGunAcilisi = (gun) => gun * QT_GUN - QT_AKSAM;
// Aylık döngünün başı: ayın ilk Pazartesisinin açılışı.
const qtAyBasi = (y, ay) => qtGunAcilisi(qtIlkPazartesi(y, ay));

// ny anını içeren döngü: { s: [Q1 başı, Q2 başı, Q3 başı, Q4 başı, Q4 sonu], to: True Open anı, toSon: True Open
// çizgisinin bittiği an, son: sonraki döngünün başı }. Hafta döngüsünde Q4 Perşembe akşamı biter; Cuma ve hafta sonu
// döngünün dışıdır (TWO çizgisi Cuma 18:00'e kadar sürer: Cuma Q4'ün uzantısı sayılır).
function qtDongu(tur, ny) {
  if (tur === "seans") {
    const s0 = Math.floor(ny / 21600) * 21600;
    return { s: [0, 1, 2, 3, 4].map((k) => s0 + k * 5400), to: s0 + 5400, toSon: s0 + 21600, son: s0 + 21600 };
  }
  if (tur === "gun") {
    const s0 = qtGunAcilisi(Math.floor((ny + QT_AKSAM) / QT_GUN));
    return { s: [0, 1, 2, 3, 4].map((k) => s0 + k * 6 * QT_SA), to: s0 + 6 * QT_SA, toSon: s0 + QT_GUN, son: s0 + QT_GUN };
  }
  if (tur === "hafta") {
    const gun = Math.floor((ny + QT_AKSAM) / QT_GUN), pzt = gun - ((qtHaftaGunu(gun) + 6) % 7);
    const s0 = qtGunAcilisi(pzt);
    return { s: [0, 1, 2, 3, 4].map((k) => s0 + k * QT_GUN), to: s0 + QT_GUN, toSon: s0 + 5 * QT_GUN, son: s0 + 7 * QT_GUN };
  }
  if (tur === "ay") {
    const d = new Date((ny + QT_AKSAM) * 1000);
    let y = d.getUTCFullYear(), ay = d.getUTCMonth();
    if (ny < qtAyBasi(y, ay)) { ay--; if (ay < 0) { ay = 11; y--; } }
    const s0 = qtAyBasi(y, ay), s4 = qtAyBasi(ay === 11 ? y + 1 : y, (ay + 1) % 12);
    return { s: [s0, s0 + 7 * QT_GUN, s0 + 14 * QT_GUN, s0 + 21 * QT_GUN, s4], to: s0 + 7 * QT_GUN, toSon: s4, son: s4 };
  }
  if (tur === "yil") {
    let y = new Date((ny + QT_AKSAM) * 1000).getUTCFullYear();
    const bas = (yy, ay) => Date.UTC(yy, ay, 1) / 1000 - QT_AKSAM;
    if (ny < bas(y, 0)) y--;
    const s = [bas(y, 0), bas(y, 3), bas(y, 6), bas(y, 9), bas(y + 1, 0)];
    return { s, to: qtGunAcilisi(qtIlkPazartesi(y, 3)), toSon: s[4], son: s[4] };
  }
  return null;
}

// [nyBas, nySon] aralığına değen döngüler (en çok sinir + 1 tane; fazlası varsa null).
function qtDongulerArasi(tur, nyBas, nySon, sinir = QT_EN_COK_DONGU) {
  const sonuc = [];
  for (let d = qtDongu(tur, nyBas); d && d.s[0] <= nySon; d = qtDongu(tur, d.son)) {
    if (sonuc.length >= sinir) return null;
    sonuc.push(d);
  }
  return sonuc;
}

// Dilime göre otomatik bant döngüsü: çeyreği birkaç mum tutan en küçük döngü.
function qtOtoBant(zd) {
  const s = ZD[zd];
  if (s <= 2 * QT_SA) return "gun";
  if (s <= 6 * QT_SA) return "hafta";
  if (s <= QT_GUN) return "ay";
  return "yil";
}
// Döngü bu dilimde çizilebilir mi: çeyreği en az iki mum tutmalı.
const qtDilimeUyar = (tur, zd) => !!qtDongusu(tur) && qtDongusu(tur)[2] >= 2 * ZD[zd];
function qtEtkinBant(a = qtAyar()) {
  const tur = a.bant === "oto" ? qtOtoBant(durum.zd) : a.bant;
  return tur !== "yok" && qtDilimeUyar(tur, durum.zd) ? tur : null;
}

// ─── Grafiğe bağlama ─────────────────────────────────────────────────────────
// Zamanı t'den küçük olmayan ilk mumun indeksi (ikili arama).
function qtIlkMum(m, t) {
  let lo = 0, hi = m.length;
  while (lo < hi) { const o = (lo + hi) >> 1; if (m[o][0] < t) lo = o + 1; else hi = o; }
  return lo;
}
// Grafik zamanı → dizi indeksi (kesirli olabilir; tam indeks o mumun açılış anı). Mum sınırına düşmeyen an, içine
// düştüğü mumun içinde oranıyla yerleşir (1D grafikte NY 18:00 gibi). Veri boşluğundaki an (hafta sonu) sonraki mumun başı.
function qtIndeks(m, t) {
  const j = qtIlkMum(m, t);
  if (j < m.length && m[j][0] === t) return j;
  if (j === 0) return 0;
  const f = (t - m[j - 1][0]) / ZD[durum.zd];
  return j - 1 + Math.min(1, Math.max(0, f));
}

// 15m verisi: True Open anı grafiğin mum sınırına düşmüyorsa fiyat buradan alınır.
const qtInce = {
  durum: new Map(), // "PARITE_15m" → "bekliyor" | "yok"
  iste() {
    const anahtar = `${durum.parite}_${QT_INCE_ZD}`;
    if (window.VERI?.[anahtar] || qtInce.durum.has(anahtar) || typeof veriYukle !== "function") return;
    qtInce.durum.set(anahtar, "bekliyor");
    const bitti = (oldu) => guvenli(QT_KIMLIK, () => {
      if (oldu && window.VERI?.[anahtar]) qtInce.durum.delete(anahtar); else qtInce.durum.set(anahtar, "yok");
      qtKatmani.guncelle();
      qtBilgiYaz();
    });
    // Sayfa aynı dosyayı o anda yüklüyorsa ikinci bir <script> eklenmez (hacim-profili.js'teki gerekçe).
    const yolda = [...document.querySelectorAll("script[src]")].find((s) => s.getAttribute("src") === `veri/${anahtar}.js`);
    if (yolda) {
      yolda.addEventListener("load", bitti(true), { once: true });
      yolda.addEventListener("error", bitti(false), { once: true });
    } else {
      veriYukle(durum.parite, QT_INCE_ZD).then(bitti(true), bitti(false));
    }
  },
};

// Grafik zamanı t'de açılan fiyat: grafiğin mumu tam t'de açılıyorsa onun açılışı, değilse 15m'nin. Bilinmiyorsa null.
// t açılmış son mumun kapanışından önce olmalı (gelecek sızmaz).
function qtAcilisFiyati(t) {
  const m = durum.mumlar;
  if (!(t < m[durum.i][0] + ZD[durum.zd])) return null;
  const j = qtIlkMum(m, t);
  if (j < m.length && m[j][0] === t) return m[j][1];
  if (ZD[durum.zd] <= ZD[QT_INCE_ZD]) return null;
  const ince = window.VERI?.[`${durum.parite}_${QT_INCE_ZD}`];
  if (!ince) { qtInce.iste(); return null; }
  const k = qtIlkMum(ince, t);
  return k < ince.length && ince[k][0] === t ? ince[k][1] : null;
}

// Ekranda çizilecekler. Saf değil ama yan etkisi yok (15m isteği dışında): { bant, bantlar, acilislar, q1 }.
//   bantlar   [{ tur, q (0–3), a, b }]                   a, b: dizi indeksi (kesirli), b açılmış son mumda kesilir
//   acilislar [{ tanim, a, b, fiyat, suren }]            True Open çizgileri; suren: döngü açılmış son mumda sürüyor
//   q1        [{ a, b, yuksek, dusuk, suren }]           Q1 ekstremleri, Q2'den döngü sonuna
function qtHesap() {
  const bos = { bant: null, bantlar: [], acilislar: [], q1: [] };
  if (!durum.mumlar || !durum.mumlar.length) return bos;
  const r = gorunenDizi();
  if (!r) return bos;
  const m = durum.mumlar, p = durum.parite, a = qtAyar(), zd = durum.zd;
  const bas = Math.max(0, Math.floor(r.from)), son = Math.min(durum.i, Math.ceil(r.to));
  if (bas > son) return bos;
  const simdi = m[durum.i][0] + ZD[zd];                        // açılmış son mumun kapanışı
  const nyBas = nySaati(p, m[bas][0]), nySon = nySaati(p, Math.min(m[son][0] + ZD[zd], simdi));
  const sag = durum.i + 1;                                       // çizimler bu indeksin solunda biter
  const T = (ny) => nydenGrafik(p, ny);
  const sonuc = { ...bos, bant: qtEtkinBant(a) };

  if (sonuc.bant) {
    const donguler = qtDongulerArasi(sonuc.bant, nyBas, nySon);
    for (const d of donguler || []) {
      for (let q = 0; q < 4; q++) {
        const t0 = T(d.s[q]), t1 = T(d.s[q + 1]);
        if (t0 >= simdi) break;
        const ia = qtIndeks(m, t0), ib = Math.min(qtIndeks(m, t1), sag);
        if (ib > ia) sonuc.bantlar.push({ tur: sonuc.bant, q, a: ia, b: ib });
      }
      if (a.q1 && T(d.s[1]) < simdi) {
        const ja = qtIlkMum(m, T(d.s[0])), jb = Math.min(qtIlkMum(m, T(d.s[1])) - 1, durum.i);
        if (ja <= jb) {
          let yuksek = -Infinity, dusuk = Infinity;
          for (let j = ja; j <= jb; j++) { if (m[j][2] > yuksek) yuksek = m[j][2]; if (m[j][3] < dusuk) dusuk = m[j][3]; }
          const ia = qtIndeks(m, T(d.s[1])), ib = Math.min(qtIndeks(m, T(d.s[4])), sag);
          if (ib > ia) sonuc.q1.push({ a: ia, b: ib, yuksek, dusuk, suren: ib >= sag });
        }
      }
    }
  }

  for (const tanim of QT_ACILISLAR) {
    if (!a[tanim[0]] || !qtDilimeUyar(tanim[2], zd)) continue;
    // Çizgi döngü boyunca sürdüğünden ekranın solunda açılmış bir döngünün çizgisi de görünür: bir döngü öncesinden başlanır.
    const ilk = qtDongu(tanim[2], nyBas);
    const donguler = qtDongulerArasi(tanim[2], ilk ? qtDongu(tanim[2], ilk.s[0] - 1).s[0] : nyBas, nySon);
    for (const d of donguler || []) {
      const t0 = T(d.to);
      const fiyat = qtAcilisFiyati(t0);
      if (fiyat == null) continue;
      const ia = qtIndeks(m, t0), ib = Math.min(qtIndeks(m, T(d.toSon)), sag);
      if (ib > ia && ib >= bas - 1) sonuc.acilislar.push({ tanim, a: ia, b: ib, fiyat, suren: ib >= sag });
    }
  }
  return sonuc;
}

// ─── Çizim ───────────────────────────────────────────────────────────────────
function qtCiz(ctx, boyut) {
  if (!gosterge.acik(QT_KIMLIK)) return;
  const h = qtHesap();
  ctx.font = "11px system-ui, sans-serif";
  const x = (j) => diziX(j - 0.5);
  const y = (f) => { const v = mumSerisi.priceToCoordinate(f); return v == null ? null : Math.round(v) + 0.5; };
  const soluk = masaRengi("yazi2");

  // Çeyrek ayraçları ve adları.
  const adlar = h.bant ? qtDongusu(h.bant)[3] : [];
  ctx.textBaseline = "bottom";
  ctx.lineWidth = 1;
  ctx.strokeStyle = soluk;
  ctx.fillStyle = soluk;
  ctx.setLineDash([3, 3]);
  for (const b of h.bantlar) {
    const x0 = x(b.a), x1 = x(b.b);
    if (x0 == null || x1 == null || x1 < 0 || x0 > boyut.width) continue;
    const xs = Math.round(x0) + 0.5;
    ctx.globalAlpha = b.q === 1 ? 0.6 : 0.3;
    ctx.beginPath(); ctx.moveTo(xs, 0); ctx.lineTo(xs, boyut.height); ctx.stroke();
    if (x1 - x0 > 30) {
      ctx.globalAlpha = 0.8;
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, boyut.height - 20, x1 - x0, 20); ctx.clip();
      ctx.fillText(x1 - x0 > 70 ? adlar[b.q] : adlar[b.q].slice(0, 2), x0 + 4, boyut.height - 4);
      ctx.restore();
    }
  }

  ctx.globalAlpha = 0.7;
  ctx.setLineDash([4, 3]);
  for (const z of h.q1) {
    if (!z.suren) continue;
    const x0 = x(z.a), x1 = x(z.b);
    if (x0 == null || x1 == null || x1 < 0 || x0 > boyut.width) continue;
    for (const f of [z.yuksek, z.dusuk]) {
      const yy = y(f);
      if (yy == null) continue;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  ctx.textAlign = "right";
  for (const c of h.acilislar) {
    if (!c.suren) continue;
    const x0 = x(c.a), x1 = x(c.b), yy = y(c.fiyat);
    if (x0 == null || x1 == null || yy == null || x1 < 0 || x0 > boyut.width) continue;
    const renk = masaRengi(c.tanim[3]);
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = renk;
    ctx.lineWidth = c.tanim[0] === "tso" ? 1 : 1.5;
    ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke();
    if (x1 - x0 > 30) {
      ctx.fillStyle = renk;
      ctx.fillText(c.tanim[1], Math.min(x1, boyut.width) - 3, yy - 2);
    }
  }
  ctx.textAlign = "left";
  ctx.globalAlpha = 1;
}

// Sürmekte olan döngülerin True Open'ı fiyat ekseninde: adı ve fiyatı, çizginin renginde.
function qtEksenEtiketleri() {
  if (!gosterge.acik(QT_KIMLIK) || !durum.mumlar) return [];
  const gorulen = new Set(), sonuc = [];
  for (const c of qtHesap().acilislar.slice().reverse()) {
    if (!c.suren || gorulen.has(c.tanim[0])) continue;
    gorulen.add(c.tanim[0]);
    const renk = () => masaRengi(c.tanim[3]);
    sonuc.push({
      coordinate: () => mumSerisi.priceToCoordinate(c.fiyat) ?? -100,
      text: () => `${c.tanim[1]} ${fiyatBicimle(c.fiyat)}`,
      textColor: () => zemineYazi(renk()),
      backColor: () => renk(),
      visible: () => true,
      tickVisible: () => true,
    });
  }
  return sonuc;
}

const qtKatmani = {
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
            try { qtCiz(ctx, mediaSize); } catch (e) { hataBildir(QT_KIMLIK, e); }
            ctx.restore();
          });
        },
      }),
    }];
  },
  priceAxisViews() {
    try { return qtEksenEtiketleri(); } catch (e) { hataBildir(QT_KIMLIK, e); return []; }
  },
};
mumSerisi.attachPrimitive(qtKatmani);

// ─── Menü ────────────────────────────────────────────────────────────────────
function qtBilgiYaz() {
  const el = document.querySelector("#qt-bilgi");
  if (!el) return;
  let metin;
  if (!gosterge.acik(QT_KIMLIK)) metin = "Kapalı";
  else {
    const a = qtAyar(), bant = qtEtkinBant(a), istenen = a.bant === "oto" ? qtOtoBant(durum.zd) : a.bant;
    const parcalar = [`Saatler New York saati; grafikte ${pariteSaatAdi(durum.parite)}`];
    if (a.bant !== "yok") parcalar.push(bant ? `Bantlar: ${qtDongusu(bant)[1]}` : `${qtDongusu(istenen)?.[1] || ""} bantları ${durum.zd}'de çizilmez (çeyrek bir muma sığıyor)`);
    const gizli = QT_ACILISLAR.filter((d) => a[d[0]] && !qtDilimeUyar(d[2], durum.zd)).map((d) => d[1]);
    if (gizli.length) parcalar.push(`${gizli.join(", ")} ${durum.zd}'de çizilmez`);
    if (qtInce.durum.get(`${durum.parite}_${QT_INCE_ZD}`) === "bekliyor") parcalar.push("15m verisi yükleniyor…");
    metin = parcalar.join(" · ");
  }
  if (el.textContent !== metin) el.textContent = metin;
}

gosterge.ekle({
  kimlik: QT_KIMLIK, ad: "Quarterly Theory", kod: "QT", tur: "seans", sira: 710, varsayilanAcik: false,
  ozet: () => {
    const a = qtAyar(), bant = qtEtkinBant(a);
    const to = QT_ACILISLAR.filter((d) => a[d[0]]).map((d) => d[1]);
    return [bant ? qtDongusu(bant)[1] : null, ...to].filter(Boolean).join(" · ") || "Boş";
  },
  kur() { qtKatmani.guncelle(); qtBilgiYaz(); },
  pencere() { qtKatmani.guncelle(); },
  mum() { qtKatmani.guncelle(); },
  sonMum() { qtKatmani.guncelle(); },
  tema() { qtKatmani.guncelle(); },
  menu(kap) {
    kap.innerHTML = `<div class="gosterge-bas">
        ${gosterge.anahtar(QT_KIMLIK, "var(--m-zarar)", "Quarterly Theory")}
        <span class="gosterge-not">New York saati</span>
      </div>
      <div class="hp-ayar">
        <span>Bantlar</span>
        <select id="qt-bant" class="girdi" title="Çeyrekleri gölgelenecek döngü; Otomatik dilime göre seçer">${QT_BANTLAR.map(([v, yazi]) => `<option value="${v}">${yazi}</option>`).join("")}</select>
      </div>
      ${QT_ACILISLAR.map(([k, kisa, , renk, aciklama]) => `<label class="onay-kap"><input data-qt="${k}" type="checkbox" class="onay-kutu">
        <span class="hp-cizgi" style="border-color:var(--m-${renk})"></span>${kisa} <span class="gosterge-not">${aciklama}</span></label>`).join("")}
      <label class="onay-kap"><input data-qt="q1" type="checkbox" class="onay-kutu">
        <span class="hp-cizgi hp-kesik" style="border-color:var(--m-yazi2)"></span>Q1 yüksek / düşük <span class="gosterge-not">Q2–Q4 boyunca</span></label>
      <p id="qt-bilgi" class="gosterge-not"></p>
      <p class="gosterge-not">Q2 (kırmızı) manipülasyon, Q3 (yeşil) dağıtım penceresi. True Open'ın üstü premium, altı discount.</p>`;
    dinle(kap.querySelector("#qt-bant"), "change", (e) => qtAyarYaz({ bant: e.target.value }), QT_KIMLIK);
    for (const el of kap.querySelectorAll("[data-qt]")) {
      dinle(el, "change", (e) => qtAyarYaz({ [e.target.dataset.qt]: e.target.checked }), QT_KIMLIK);
    }
  },
  menuYaz() {
    const a = qtAyar();
    const bant = document.querySelector("#qt-bant");
    if (bant) bant.value = a.bant;
    for (const el of document.querySelectorAll("[data-qt]")) el.checked = !!a[el.dataset.qt];
    qtBilgiYaz();
  },
});

// Kaydırma/yakınlaştırmada bantlar görünür aralığa göre yeniden hesaplanır.
grafik.timeScale().subscribeVisibleLogicalRangeChange(guvenli(QT_KIMLIK, () => { if (gosterge.acik(QT_KIMLIK)) qtKatmani.guncelle(); }));

modulHazir("quarterly");
