"use strict";

// Paralel kanal: iki noktayla (nokta: 2) taban çizgisi çizilir; paralel ikinci çizgi oluşturma anında
// taban çizgisinin üstüne, görünen fiyat aralığının ~%10'u kadar uzağa konur ve fiyat farkı (c.kayma)
// olarak saklanır. İki çizginin arası saydam dolgulu, ortada kesikli orta çizgi vardır.
// Tutamaklar: taban iki ucu + paralel çizginin ortasındaki tutamak (sürükleyince c.kayma değişir).
// Gövdeden sürükleme bütün kanalı taşır; c.kayma fiyat farkı olarak korunduğu için zaman dilimi değişince
// de aynı fiyat aralığında kalır.

const KANAL_TUR = "kanal";
const KANAL_VARSAYILAN_ORAN = 0.1;
const KANAL_IKON =
  '<path d="M3 12.5L13.5 3.5M6.5 16.5L17 7.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>' +
  '<path d="M4.75 14.5L15.25 5.5" stroke="currentColor" stroke-width="1.1" stroke-dasharray="2.2 2" opacity="0.7"/>';

// Görünen fiyat aralığının ~%10'u: önce grafik tuvalinin üst-alt fiyatlarından, henüz hazır değilse
// yalnızca açılmış (durum.i'yi geçmeyen) görünen mumların yüksek-düşük farkından hesaplanır.
function kanalVarsayilanKayma(c) {
  const alan = $("#grafik");
  const yuk = alan ? alan.clientHeight - grafik.timeScale().height() : 0;
  if (yuk > 0) {
    const ust = mumSerisi.coordinateToPrice(0), alt = mumSerisi.coordinateToPrice(yuk);
    if (Number.isFinite(ust) && Number.isFinite(alt) && ust !== alt) {
      return Math.abs(ust - alt) * KANAL_VARSAYILAN_ORAN;
    }
  }
  const m = durum.mumlar;
  if (Array.isArray(m) && durum.i >= 0) {
    const r = gorunenDizi();
    const bas = Math.max(0, Math.floor(r ? r.from : Math.max(0, durum.i - 100)));
    const bit = Math.min(durum.i, Math.ceil(r ? r.to : durum.i));
    let enY = -Infinity, enD = Infinity;
    for (let j = bas; j <= bit; j++) {
      if (m[j][2] > enY) enY = m[j][2];
      if (m[j][3] < enD) enD = m[j][3];
    }
    if (enY > enD && Number.isFinite(enY) && Number.isFinite(enD)) {
      return (enY - enD) * KANAL_VARSAYILAN_ORAN;
    }
  }
  const p0 = c?.n?.[0]?.p;
  return Number.isFinite(p0) && p0 !== 0 ? Math.abs(p0) * 0.02 : 1;
}

// Paralel tutamak sürüklenirken kaymanın sürükleme başındaki değeri (id → { s: cizim.surukle, c, kayma: c.kayma'nın
// kendisi (yoksa undefined), baz: hesaplanan kayma }). Bırakınca silinir; sürükleme bir hatayla yarıda kalırsa
// ("hata" olayı, fare.js noktaları geri alır) kayma da buradan geri alınır.
const kanalSurukleBasi = new Map();

// Negatif ve 0 kayma geçerlidir (paralel çizgi tabanın altına sürüklenebilir); eski kayıtta yoksa varsayılan hesaplanır.
const kanalKayma = (c) => (Number.isFinite(c?.kayma) ? c.kayma : kanalVarsayilanKayma(c));

// Paralel orta tutamağın zamanı: veri boşluğu varsa bile ekranda iki ucun tam ortasında dursun.
function kanalOrtaT(c) {
  return durum.mumlar
    ? dizidenZamana((zamandanDizi(c.n[0].t) + zamandanDizi(c.n[1].t)) / 2)
    : (c.n[0].t + c.n[1].t) / 2;
}

// Taban (a-b), paralel (ap-bp) ve orta çizgi (am-bm) piksel uçları; ekrana çevrilemeyen uç varsa null.
function kanalNoktalari(c) {
  const kayma = kanalKayma(c);
  const x0 = xHesapla(c.n[0].t), x1 = xHesapla(c.n[1].t);
  const y0 = yHesapla(c.n[0].p), y1 = yHesapla(c.n[1].p);
  const y0p = yHesapla(c.n[0].p + kayma), y1p = yHesapla(c.n[1].p + kayma);
  const y0m = yHesapla(c.n[0].p + kayma / 2), y1m = yHesapla(c.n[1].p + kayma / 2);
  if ([x0, x1, y0, y1, y0p, y1p, y0m, y1m].some((v) => v == null || !Number.isFinite(v))) return null;
  return {
    a: { x: x0, y: y0 }, b: { x: x1, y: y1 },
    ap: { x: x0, y: y0p }, bp: { x: x1, y: y1p },
    am: { x: x0, y: y0m }, bm: { x: x1, y: y1m },
  };
}

function kanalParcaUzakligi(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, boy2 = dx * dx + dy * dy;
  const k = boy2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / boy2)) : 0;
  return uzaklik(x, y, ax + k * dx, ay + k * dy);
}

cizim.turEkle(KANAL_TUR, {
  ad: "Paralel kanal",
  ikon: KANAL_IKON,
  kategori: "cizgiler", bolum: "Kanallar", sira: 18,
  nokta: 2,
  varsayilanStil: { renk: "var(--m-cizim)", kalinlik: 1.5, cizgi: "duz", dolgu: "var(--m-cizim)", dolguSaydamlik: 0.1 },
  stilAlanlari: [
    { alan: "renk", tip: "renk", ad: "Çizgi" },
    { alan: "dolgu", tip: "dolgu", ad: "Dolgu", saydamlik: "dolguSaydamlik" },
    { alan: "kalinlik", tip: "kalinlik" },
    { alan: "cizgi", tip: "cizgi" },
  ],
  // Eski kayıtlarda c.kayma olmayabilir; ancak varsa sonlu sayı olmalıdır.
  dogrula: (c) => c.n.length >= 2 && (c.kayma === undefined || Number.isFinite(c.kayma)),
  // Paralel tutamağa { ti: null, pi: 0 } verilince fare.js dikey ok ("ns-resize") gösterir ve c.n[0].p'ye
  // güncel fare fiyatını yazar; surukleSonrasi tabanı geri alıp farkı c.kayma'ya aktarır.
  tutamaklar: (c) => [
    tut(c, 0, 0),
    tut(c, 1, 1),
    { ti: null, pi: 0, t: kanalOrtaT(c), p: (c.n[0].p + c.n[1].p) / 2 + kanalKayma(c) },
  ],
  surukleSonrasi(c) {
    const s = cizim.surukle;
    if (!s || s.c !== c || s.tutamak === "govde") return;
    if (s.tutamak.ti == null && s.tutamak.pi === 0) {
      const fareP = c.n[0].p;
      c.n[0].p = s.kopya[0].p;
      let b = kanalSurukleBasi.get(c.id);
      if (!b || b.s !== s) kanalSurukleBasi.set(c.id, (b = { s, c, kayma: c.kayma, baz: kanalKayma(c) }));
      c.kayma = b.baz + (fareP - s.bas.p);
    }
  },
  birakinca(c) {
    kanalSurukleBasi.delete(c.id);
  },
  ciz(ctx, c, boyut, secili, stil) {
    const k = kanalNoktalari(c);
    if (!k) return;
    if (Number(stil.dolguSaydamlik) > 0) {
      ctx.fillStyle = cizimRgba(stil.dolgu, stil.dolguSaydamlik);
      ctx.beginPath();
      ctx.moveTo(k.a.x, k.a.y);
      ctx.lineTo(k.b.x, k.b.y);
      ctx.lineTo(k.bp.x, k.bp.y);
      ctx.lineTo(k.ap.x, k.ap.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.save();
    ctx.strokeStyle = stil.renk;
    ctx.lineWidth = Math.max(1, (Number(stil.kalinlik) || 1) * 0.75);
    ctx.setLineDash([5, 4]);
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(k.am.x, k.am.y);
    ctx.lineTo(k.bm.x, k.bm.y);
    ctx.stroke();
    ctx.restore();

    cizgiUygula(ctx, stil, secili ? 1 : 0);
    ctx.lineCap = stil.cizgi === "nokta" ? "round" : "butt";
    ctx.beginPath();
    ctx.moveTo(k.a.x, k.a.y);
    ctx.lineTo(k.b.x, k.b.y);
    ctx.moveTo(k.ap.x, k.ap.y);
    ctx.lineTo(k.bp.x, k.bp.y);
    ctx.stroke();
  },
  isabet(c, x, y) {
    const k = kanalNoktalari(c);
    if (!k) return null;
    const xs = [k.a.x, k.b.x, k.ap.x, k.bp.x], ys = [k.a.y, k.b.y, k.ap.y, k.bp.y];
    const xMin = Math.min(...xs), xMax = Math.max(...xs), yMin = Math.min(...ys), yMax = Math.max(...ys);
    if (x < xMin - YAKINLIK || x > xMax + YAKINLIK || y < yMin - YAKINLIK || y > yMax + YAKINLIK) return null;
    if (
      kanalParcaUzakligi(x, y, k.a.x, k.a.y, k.b.x, k.b.y) <= YAKINLIK ||
      kanalParcaUzakligi(x, y, k.ap.x, k.ap.y, k.bp.x, k.bp.y) <= YAKINLIK ||
      kanalParcaUzakligi(x, y, k.am.x, k.am.y, k.bm.x, k.bm.y) <= YAKINLIK
    ) return "govde";
    if (k.a.x !== k.b.x) {
      const sol = Math.min(k.a.x, k.b.x), sag = Math.max(k.a.x, k.b.x);
      if (x >= sol && x <= sag) {
        const oran = (x - k.a.x) / (k.b.x - k.a.x);
        const yTaban = k.a.y + oran * (k.b.y - k.a.y);
        const yParalel = k.ap.y + oran * (k.bp.y - k.ap.y);
        if (y >= Math.min(yTaban, yParalel) && y <= Math.max(yTaban, yParalel)) return "govde";
      }
    } else if (Math.abs(x - k.a.x) <= YAKINLIK && y >= yMin && y <= yMax) {
      return "govde";
    }
    return null;
  },
});

// Oluşturma anında paralel çizgi kayması hesaplanıp çizime yazılır; böylece önizleme de aynı kaymayla çizilir.
olay.dinle("cizim", () => {
  const c = cizim.yapim?.c;
  if (c && c.tur === KANAL_TUR && !Number.isFinite(c.kayma)) {
    c.kayma = kanalVarsayilanKayma(c);
  }
}, KANAL_TUR);

// Hata toparlaması: fare.js yarım sürüklemenin noktalarını geri alır (dinleyicisi bundan önce eklenir); kayma da
// sürükleme başındaki değerine döner.
olay.dinle("hata", () => {
  if (!kanalSurukleBasi.size) return;
  for (const { c, kayma } of kanalSurukleBasi.values()) {
    if (kayma === undefined) delete c.kayma; else c.kayma = kayma;
  }
  kanalSurukleBasi.clear();
  yenidenCiz();
}, KANAL_TUR);

modulHazir("kanal");
