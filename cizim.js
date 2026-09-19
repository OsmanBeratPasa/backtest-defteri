"use strict";

// Çizim araçları: yatay çizgi, dikdörtgen, Fibonacci, çapalı VWAP. (Long/Short pozisyon kutusu pozisyon.js'te.)
//
// Çizimler mum numarasına değil ZAMANA ve FİYATA bağlanır. Böylece 4h'te çizilen bir kutu
// 15m'ye ya da 1D'ye geçince de aynı yerde durur (TradingView'deki gibi). Çizimler parite
// başına tutulur. Ekrana çevirme her karede yeniden yapılır: zaman → mantıksal indeks →
// piksel, fiyat → piksel. Grafik kaydırılınca ya da yakınlaştırılınca çizim kendiliğinden uyar.
//
// Grafik kütüphanesinin hazır çizim aracı yok; çizimler kütüphanenin "primitive" katmanına
// kendi elimizle canvas'a çiziliyor.

const CIZIM_ANAHTARI = "backtest-replay-cizimler";
const CIZIM_RENK = { yatay: "#2962ff", kutu: "#9c27b0", kutuDolgu: "rgba(156,39,176,.12)", tutamak: "#2962ff" };
// Fibonacci varsayılanı: TradingView'in düzeltme seviyeleri ve renkleri, açık. Uzatma seviyeleri
// (hedef için) hazır ama kapalı gelir. Osman'ın ayarı `ayar.fib`'te (replay.js'teki ayar deposu).
const FIB_VARSAYILAN = {
  seviyeler: [
    { d: -0.618, renk: "#9c27b0", acik: false }, { d: -0.272, renk: "#e91e63", acik: false },
    { d: 0, renk: "#787b86", acik: true }, { d: 0.236, renk: "#f23645", acik: true },
    { d: 0.382, renk: "#ff9800", acik: true }, { d: 0.5, renk: "#4caf50", acik: true },
    { d: 0.618, renk: "#089981", acik: true }, { d: 0.786, renk: "#2962ff", acik: true },
    { d: 1, renk: "#787b86", acik: true },
    { d: 1.272, renk: "#e91e63", acik: false }, { d: 1.618, renk: "#9c27b0", acik: false },
  ],
  fiyat: true, dolgu: true, uzat: false, ters: false,
};
const fibAyar = () => (ayar.fib ||= structuredClone(FIB_VARSAYILAN));
// Açık seviyeler, küçükten büyüğe: [[değer, renk], …]
const fibSeviyeleri = () => fibAyar().seviyeler.filter((s) => s.acik && isFinite(s.d))
  .sort((a, b) => a.d - b.d).map((s) => [s.d, s.renk]);
const YAKINLIK = 7; // bir çizgiye tıklanmış sayılması için en fazla piksel mesafe
const TUTAMAK_YAKINLIK = 10; // tutamak dairesinin tutulabildiği yarıçap (çizilen daireden büyük)

const cizim = {
  depo: (() => { try { return JSON.parse(localStorage.getItem(CIZIM_ANAHTARI)) || {}; } catch { return {}; } })(),
  arac: "imlec",   // imlec | yatay | kutu | fib (| long | short → pozisyon.js)
  secili: null,    // seçili çizimin id'si
  uzerinde: null,  // farenin üstünde durduğu çizimin id'si (tutamakları görünsün diye)
  yapim: null,     // çizilmekte olan iki noktalı çizim: { c, basX, basY }
  surukle: null,   // { c, tutamak: {ti, pi} | "govde", bas: {t,p}, kopya }
  // Başka dosyalar (pozisyon.js) kendi türlerini buraya ekler: { ciz, isabet, tutamaklar, tek }
  turler: {},
};

const cizimKaydet = () => { try { localStorage.setItem(CIZIM_ANAHTARI, JSON.stringify(cizim.depo)); } catch { /* önemsiz */ } };
const cizimler = () => (cizim.depo[durum.parite] ||= []);
const seciliCizim = () => cizimler().find((c) => c.id === cizim.secili) || null;

// ─── Koordinat çevirileri ────────────────────────────────────────────────────
// Zaman → mantıksal indeks: zamanın düştüğü mumun indeksi + mum içindeki oran. Veride nadir
// boşluklar var (ör. 24.03.2023 12:30–14:00 UTC, Binance işlemleri durdurdu); boşluğa düşen bir
// zaman sonraki mumu geçmesin diye oran 1'de kesilir.
// Açılmamış mumların yalnızca zaman damgası kullanılır, fiyatı değil; geleceğe dair bilgi sızmaz.
function zamandanMantiksal(t) {
  const m = durum.mumlar, sure = ZD[durum.zd], son = m.length - 1;
  if (t <= m[0][0]) return (t - m[0][0]) / sure;
  if (t >= m[son][0]) return son + (t - m[son][0]) / sure;
  let lo = 0, hi = son;
  while (lo < hi) { const o = (lo + hi + 1) >> 1; if (m[o][0] <= t) lo = o; else hi = o - 1; }
  return lo + Math.min(1, (t - m[lo][0]) / sure);
}
function mantiksaldanZamana(l) {
  const m = durum.mumlar, sure = ZD[durum.zd], son = m.length - 1;
  const i = Math.floor(l);
  if (i < 0) return m[0][0] + l * sure;
  if (i > son) return m[son][0] + (l - son) * sure;
  return m[i][0] + (l - i) * sure;
}
const xHesapla = (t) => grafik.timeScale().logicalToCoordinate(zamandanMantiksal(t));
const yHesapla = (p) => mumSerisi.priceToCoordinate(p);
function noktaBul(x, y) {
  const l = grafik.timeScale().coordinateToLogical(x);
  const p = mumSerisi.coordinateToPrice(y);
  return l == null || p == null ? null : { t: mantiksaldanZamana(l), p };
}
const fiyatYaz = (p) => mumSerisi.priceFormatter().format(p);
const uzaklik = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Bir noktanın yatay bir parçaya (x1..x2, y) uzaklığı.
function parcayaYakin(x, y, x1, x2, yy) {
  const [a, b] = x1 < x2 ? [x1, x2] : [x2, x1];
  return x >= a - YAKINLIK && x <= b + YAKINLIK && Math.abs(y - yy) <= YAKINLIK;
}

// ─── Türler ──────────────────────────────────────────────────────────────────
// Her tür: ciz(ctx, c, boyut, secili), tek: tek tıkla mı çizilir,
// tutamaklar(c) → [{ ti, pi, t, p }, …]: ekranda (t, p) noktasında duran daire; sürüklenince
//   c.n[ti]'nin zamanını ve c.n[pi]'nin fiyatını taşır. ti ya da pi null olabilir: o zaman
//   tutamak yalnızca tek yönde çalışır (sol/sağ kenar yalnızca zaman, üst/alt kenar yalnızca fiyat).
// isabet(c, x, y) → null | "govde" (bütün çizimi taşı) | { ti, pi } (kenardan tutuldu).
const tut = (c, ti, pi) => ({
  ti, pi,
  t: ti != null ? c.n[ti].t : (c.n[0].t + c.n[1].t) / 2,
  p: pi != null ? c.n[pi].p : (c.n[0].p + c.n[1].p) / 2,
});
cizim.turler.yatay = {
  tek: true,
  tutamaklar: () => [],
  ciz(ctx, c, boyut, secili) {
    const y = yHesapla(c.n[0].p);
    if (y == null) return;
    ctx.strokeStyle = CIZIM_RENK.yatay;
    ctx.lineWidth = secili ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(boyut.width, y); ctx.stroke();
  },
  isabet(c, x, y) {
    const yy = yHesapla(c.n[0].p);
    return yy != null && Math.abs(y - yy) <= YAKINLIK ? "govde" : null;
  },
  // Fiyat ekseninde, TradingView'deki gibi çizginin fiyat etiketi.
  eksen: (c) => ({ p: c.n[0].p, renk: CIZIM_RENK.yatay }),
};

cizim.turler.kutu = {
  // Dört köşe ve dört kenarın ortası. Köşe iki yönde, kenar tek yönde taşır.
  tutamaklar: (c) => [
    tut(c, 0, 0), tut(c, 1, 1), tut(c, 0, 1), tut(c, 1, 0),
    tut(c, 0, null), tut(c, 1, null), tut(c, null, 0), tut(c, null, 1),
  ],
  ciz(ctx, c) {
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
    if ([x1, x2, y1, y2].includes(null)) return;
    ctx.fillStyle = CIZIM_RENK.kutuDolgu;
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    ctx.strokeStyle = CIZIM_RENK.kutu;
    ctx.lineWidth = 1;
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
  },
  // Kenarın herhangi bir yerinden tutmak o kenarı taşır; içi bütün kutuyu taşır.
  isabet(c, x, y) {
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t), y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
    if ([x1, x2, y1, y2].includes(null)) return null;
    const icinde = x >= Math.min(x1, x2) - YAKINLIK && x <= Math.max(x1, x2) + YAKINLIK &&
                   y >= Math.min(y1, y2) - YAKINLIK && y <= Math.max(y1, y2) + YAKINLIK;
    if (!icinde) return null;
    if (Math.abs(x - x1) <= YAKINLIK) return { ti: 0, pi: null };
    if (Math.abs(x - x2) <= YAKINLIK) return { ti: 1, pi: null };
    if (Math.abs(y - y1) <= YAKINLIK) return { ti: null, pi: 0 };
    if (Math.abs(y - y2) <= YAKINLIK) return { ti: null, pi: 1 };
    return "govde";
  },
};

// Fibonacci düzeltme: 1. nokta = seviye 1, 2. nokta = seviye 0 (TradingView'deki yön).
// Dipten tepeye çekilirse 0 tepede, 1 dipte olur; 0,618 "tepeden %61,8 geri çekilme" demek.
// "Ters çevir" ayarı iki noktanın rolünü değiştirir.
function fibFiyati(c, seviye) {
  const [bir, sifir] = fibAyar().ters ? [c.n[1].p, c.n[0].p] : [c.n[0].p, c.n[1].p];
  return sifir + (bir - sifir) * seviye;
}
cizim.turler.fib = {
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut) {
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
    if (x1 == null || x2 == null) return;
    const a = fibAyar(), seviyeler = fibSeviyeleri();
    const sol = Math.min(x1, x2), sag = a.uzat ? boyut.width : Math.max(x1, x2);
    // Seviyeler arası hafif dolgu
    for (let k = 0; a.dolgu && k < seviyeler.length - 1; k++) {
      const ya = yHesapla(fibFiyati(c, seviyeler[k][0])), yb = yHesapla(fibFiyati(c, seviyeler[k + 1][0]));
      if (ya == null || yb == null) continue;
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = seviyeler[k + 1][1];
      ctx.fillRect(sol, ya, sag - sol, yb - ya);
      ctx.globalAlpha = 1;
    }
    // Çapraz kesikli çizgi: iki nokta arasındaki hareket
    const y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
    if (y1 != null && y2 != null) {
      ctx.setLineDash([4, 4]); ctx.strokeStyle = "#787b86"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.font = "11px system-ui, sans-serif";
    ctx.textBaseline = "bottom";
    for (const [seviye, renk] of seviyeler) {
      const fiyat = fibFiyati(c, seviye);
      const y = yHesapla(fiyat);
      if (y == null) continue;
      ctx.strokeStyle = renk; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(sol, y); ctx.lineTo(sag, y); ctx.stroke();
      ctx.fillStyle = renk;
      ctx.fillText(a.fiyat ? `${seviye} (${fiyatYaz(fiyat)})` : `${seviye}`, sol + 4, y - 2);
    }
  },
  ayarlar: () => fibAyarAc(),
  // Seviyelerin kapladığı alanın tamamı tıklanabilir; yalnızca ince çizgilere denk getirmek zordu.
  isabet(c, x, y) {
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
    const ys = [...fibSeviyeleri().map(([s]) => s), 0, 1].map((s) => yHesapla(fibFiyati(c, s))).filter((v) => v != null);
    if (x1 == null || x2 == null || !ys.length) return null;
    const icinde = x >= Math.min(x1, x2) - YAKINLIK && x <= Math.max(x1, x2) + YAKINLIK &&
                   y >= Math.min(...ys) - YAKINLIK && y <= Math.max(...ys) + YAKINLIK;
    return icinde ? "govde" : null;
  },
};

// ─── Çapalı VWAP ─────────────────────────────────────────────────────────────
// Tıklanan mumdan (çapa) başlayan VWAP: Σ(tipik × hacim) / Σ hacim, tipik = (y + d + k) / 3.
// Oturum VWAP'ından farkı sıfırlanmaması: "şu dipten/kırılımdan beri alanların ortalama maliyeti".
// Yalnızca açılmış mumlar kullanılır; çapa henüz açılmamış bir mumdaysa çizgi hiç çizilmez.
// Çapa zamana bağlı (c.n[0].t); zaman dilimi değişince o anı içeren mumdan yeniden hesaplanır.
const AVWAP_RENK = "#ff9800";
// Her yeni mumda baştan hesaplamamak için birikim saklanır. Çapa, parite, zaman dilimi değişirse
// ya da replay geriye alınırsa (son > durum.i) baştan kurulur.
const avwapBellek = new Map();
function avwapDegerleri(c) {
  const m = durum.mumlar;
  const bas = Math.max(0, Math.floor(zamandanMantiksal(c.n[0].t) + 1e-9));
  if (bas > durum.i) return null;
  const anahtar = `${durum.parite}|${durum.zd}|${bas}`;
  let o = avwapBellek.get(c.id);
  if (!o || o.anahtar !== anahtar || o.son > durum.i) {
    o = { anahtar, bas, son: bas - 1, pv: 0, v: 0, degerler: [] };
    avwapBellek.set(c.id, o);
  }
  for (let j = o.son + 1; j <= durum.i; j++) {
    const tipik = (m[j][2] + m[j][3] + m[j][4]) / 3;
    o.pv += tipik * m[j][5];
    o.v += m[j][5];
    o.degerler.push(o.v > 0 ? o.pv / o.v : tipik);
  }
  o.son = durum.i;
  return o;
}

cizim.turler.avwap = {
  tek: true,
  // Tek tutamak: çapa mumunda. Yalnızca zamanı taşır (fiyat hesaptan gelir).
  tutamaklar(c) {
    const o = avwapDegerleri(c);
    return o ? [{ ti: 0, pi: null, t: durum.mumlar[o.bas][0], p: o.degerler[0] }] : [];
  },
  ciz(ctx, c, boyut, secili) {
    const o = avwapDegerleri(c);
    const r = grafik.timeScale().getVisibleLogicalRange();
    if (!o || !r) return;
    const ts = grafik.timeScale();
    const bas = Math.max(o.bas, Math.floor(r.from) - 1), bit = Math.min(o.son, Math.ceil(r.to) + 1);
    ctx.strokeStyle = AVWAP_RENK;
    ctx.lineWidth = secili ? 2.5 : 2;
    ctx.beginPath();
    let ilk = true;
    for (let j = bas; j <= bit; j++) {
      const x = ts.logicalToCoordinate(j), y = yHesapla(o.degerler[j - o.bas]);
      if (x == null || y == null) continue;
      if (ilk) { ctx.moveTo(x, y); ilk = false; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Çapada küçük bir işaret ve ad
    const xa = ts.logicalToCoordinate(o.bas), ya = yHesapla(o.degerler[0]);
    if (xa != null && ya != null) {
      ctx.fillStyle = AVWAP_RENK;
      ctx.beginPath(); ctx.arc(xa, ya, 3, 0, Math.PI * 2); ctx.fill();
      ctx.font = "11px system-ui, sans-serif"; ctx.textBaseline = "bottom";
      ctx.fillText("AVWAP", xa + 6, ya - 4);
    }
  },
  isabet(c, x, y) {
    const o = avwapDegerleri(c);
    const l = grafik.timeScale().coordinateToLogical(x);
    if (!o || l == null) return null;
    const j = Math.round(l);
    if (j < o.bas || j > o.son) return null;
    const yy = yHesapla(o.degerler[j - o.bas]);
    return yy != null && Math.abs(y - yy) <= YAKINLIK ? "govde" : null;
  },
  silinince: (c) => avwapBellek.delete(c.id),
  eksen(c) {
    const o = avwapDegerleri(c);
    return o ? { p: o.degerler[o.degerler.length - 1], renk: AVWAP_RENK } : null;
  },
};

// ─── Fibonacci ayar penceresi ────────────────────────────────────────────────
// Her değişiklik anında uygulanır ve kaydedilir; ayrı bir "Kaydet" düğmesi yok.
function fibAyarAc() {
  fibSatirlari();
  const a = fibAyar();
  const secenek = (ad, yazi) => `<label class="flex cursor-pointer items-center gap-2">
      <input type="checkbox" class="checkbox checkbox-xs" data-fib-secenek="${ad}" ${a[ad] ? "checked" : ""}> ${yazi}</label>`;
  $("#fib-secenekler").innerHTML = secenek("fiyat", "Fiyatları göster") + secenek("dolgu", "Dolgu") +
    secenek("uzat", "Çizgileri sağa uzat") + secenek("ters", "Ters çevir");
  $("#fib-ayar").showModal();
}

function fibSatirlari() {
  $("#fib-satirlar").innerHTML = fibAyar().seviyeler.map((s, k) => `
    <div class="grid grid-cols-[1.5rem_1fr_2.5rem_1.75rem] items-center gap-2 rounded-field px-1 hover:bg-base-200" data-fib-satir="${k}">
      <input type="checkbox" class="checkbox checkbox-xs" data-fib="acik" ${s.acik ? "checked" : ""} title="Göster / gizle">
      <input type="text" inputmode="decimal" class="input input-xs w-full tabular-nums" data-fib="d" value="${s.d}">
      <input type="color" class="h-6 w-10 cursor-pointer rounded border-0 bg-transparent p-0" data-fib="renk" value="${s.renk}">
      <button type="button" class="btn btn-ghost btn-xs btn-square text-base-content/50" data-fib="sil" title="Seviyeyi sil">✕</button>
    </div>`).join("");
}

function fibDegisti() { ayarKaydet(); yenidenCiz(); }

$("#fib-satirlar").addEventListener("input", (e) => {
  const satir = e.target.closest("[data-fib-satir]"), alan = e.target.dataset.fib;
  if (!satir || !alan) return;
  const s = fibAyar().seviyeler[Number(satir.dataset.fibSatir)];
  if (alan === "acik") s.acik = e.target.checked;
  else if (alan === "renk") s.renk = e.target.value;
  else if (alan === "d") {
    // Virgül de nokta da olur: 0,618 ya da 0.618
    const v = Number(e.target.value.trim().replace(",", "."));
    e.target.classList.toggle("input-error", !isFinite(v) || e.target.value.trim() === "");
    if (!isFinite(v) || e.target.value.trim() === "") return;
    s.d = v;
  }
  fibDegisti();
});
$("#fib-satirlar").addEventListener("click", (e) => {
  if (e.target.closest("[data-fib]")?.dataset.fib !== "sil") return;
  fibAyar().seviyeler.splice(Number(e.target.closest("[data-fib-satir]").dataset.fibSatir), 1);
  fibSatirlari();
  fibDegisti();
});
$("#fib-ekle").addEventListener("click", () => {
  fibAyar().seviyeler.push({ d: 0.705, renk: "#00bcd4", acik: true });
  fibSatirlari();
  fibDegisti();
  const son = $("#fib-satirlar").lastElementChild.querySelector("[data-fib=d]");
  son.focus(); son.select();
});
$("#fib-sifirla").addEventListener("click", () => {
  ayar.fib = structuredClone(FIB_VARSAYILAN);
  fibAyarAc();
  fibDegisti();
});
$("#fib-secenekler").addEventListener("change", (e) => {
  const ad = e.target.dataset.fibSecenek;
  if (!ad) return;
  fibAyar()[ad] = e.target.checked;
  fibDegisti();
});

// ─── Grafik katmanı ──────────────────────────────────────────────────────────
// Lightweight Charts "primitive": grafik her yeniden çizildiğinde bizim çizimlerimizi de çizer.
const cizimKatmani = {
  guncelle: () => {},
  attached({ requestUpdate }) { this.guncelle = requestUpdate; },
  detached() {},
  updateAllViews() {},
  paneViews() {
    return [{
      zOrder: () => "top",
      renderer: () => ({
        draw: (hedef) => hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
          if (!durum.mumlar) return;
          const hepsi = [...cizimler(), ...(cizim.yapim ? [cizim.yapim.c] : [])];
          for (const c of hepsi) {
            const tur = cizim.turler[c.tur];
            if (!tur) continue;
            ctx.save();
            tur.ciz(ctx, c, mediaSize, c.id === cizim.secili);
            ctx.restore();
            if (!c.kilitli && (c.id === cizim.secili || c.id === cizim.uzerinde)) tutamaklariCiz(ctx, c, c.id === cizim.secili);
          }
        }),
      }),
    }];
  },
  // Otomatik fiyat ölçeği yalnızca mumlara bakar; bir tür "olcek(c)" ile fiyat verirse (açık işlemin
  // stop ve hedefi) ölçek onları da içine alır, böylece kutu ekrandan taşmaz.
  autoscaleInfo() {
    if (!durum.mumlar) return null;
    // Sürüklenen çizimin sürükleme başındaki hâli kullanılır: yoksa ölçek tutamağın peşine düşer,
    // tutamak ekranın kenarına çekildikçe ölçek büyür ve çizgi fareden kaçar.
    const s = cizim.surukle;
    const fiyatlar = cizimler().flatMap((c) =>
      cizim.turler[c.tur]?.olcek?.(s?.c === c ? { ...c, n: s.kopya } : c) || []);
    if (!fiyatlar.length) return null;
    return { priceRange: { minValue: Math.min(...fiyatlar), maxValue: Math.max(...fiyatlar) } };
  },
  // Fiyat eksenindeki etiketler (yatay çizgi ve pozisyon kutusu seviyeleri).
  priceAxisViews() {
    if (!durum.mumlar) return [];
    const etiketler = [];
    for (const c of cizimler()) {
      const e = cizim.turler[c.tur]?.eksen?.(c);
      if (!e) continue;
      for (const { p, renk } of [].concat(e)) {
        etiketler.push({
          coordinate: () => yHesapla(p) ?? -100,
          text: () => fiyatYaz(p),
          textColor: () => "#ffffff",
          backColor: () => renk,
          visible: () => true,
          tickVisible: () => true,
        });
      }
    }
    return etiketler;
  },
};
mumSerisi.attachPrimitive(cizimKatmani);
const yenidenCiz = () => { cizimKatmani.guncelle(); cubukGuncelle(); };

function tutamakKonumlari(c) {
  return cizim.turler[c.tur].tutamaklar(c).map((h) => ({ ...h, x: xHesapla(h.t), y: yHesapla(h.p) }));
}

// Seçili çizimde tam, yalnızca üstünde durulan çizimde soluk daireler.
function tutamaklariCiz(ctx, c, secili) {
  for (const { x, y } of tutamakKonumlari(c)) {
    if (x == null || y == null) continue;
    ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.globalAlpha = secili ? 1 : 0.6;
    ctx.fillStyle = document.documentElement.dataset.theme === "dark" ? "#1d232a" : "#ffffff";
    ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = CIZIM_RENK.tutamak; ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// ─── Fare ────────────────────────────────────────────────────────────────────
const kap = $("#grafik");

// Grafiğin kendi kaydırma/yakınlaştırmasını, çizim yaparken ve sürüklerken kapatırız;
// yoksa kutu çizmek için fareyi sürüklemek grafiği de kaydırırdı.
function grafikEtkilesimi(acik) {
  grafik.applyOptions({ handleScroll: acik, handleScale: acik });
}

function fareKonumu(e) {
  const r = kap.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
// Fiyat ekseninin üstüne tıklamaları yok say (orası grafik alanı değil).
const alanIcinde = (x) => x <= grafik.timeScale().width();

// Tıklanan yerdeki çizimi ve tutulan yeri bul. Sıra: seçili çizimin tutamakları, sonra en üstteki
// çizimden başlayarak her çizimin tutamakları ve kendisi. Böylece seçmeden de köşeden tutulabilir.
function isabetBul(x, y) {
  const tutamakta = (c) => {
    if (c.kilitli) return null;
    const h = tutamakKonumlari(c).find((h) => h.x != null && h.y != null && uzaklik(x, y, h.x, h.y) <= TUTAMAK_YAKINLIK);
    return h ? { c, tutamak: { ti: h.ti, pi: h.pi } } : null;
  };
  const s = seciliCizim();
  const sHit = s && tutamakta(s);
  if (sHit) return sHit;
  const liste = cizimler();
  for (let k = liste.length - 1; k >= 0; k--) {
    const c = liste[k], tur = cizim.turler[c.tur];
    if (!tur) continue;
    const hit = tutamakta(c);
    if (hit) return hit;
    const i = tur.isabet(c, x, y);
    if (i) return { c, tutamak: i };
  }
  return null;
}

// Tutulan yere göre imleç: köşe çapraz ok, kenar yatay ya da dikey ok, gövde dört yönlü ok.
function imlecSekli(hit) {
  if (!hit) return "";
  if (hit.c.kilitli) return "pointer";
  const h = hit.tutamak;
  if (h === "govde") return cizim.turler[hit.c.tur].govdeSabit ? "pointer" : "move";
  if (h.ti == null) return "ns-resize";
  if (h.pi == null) return "ew-resize";
  // Köşe: karşı köşeye göre hangi çapraz olduğu (zaman sağa, fiyat yukarı artar)
  const c = hit.c, dx = c.n[h.ti].t - (c.n[1 - h.ti]?.t ?? 0), dy = c.n[h.pi].p - (c.n[1 - h.pi]?.p ?? 0);
  return (dx > 0) === (dy > 0) ? "nesw-resize" : "nwse-resize";
}

function aracSec(ad) {
  if (ad !== "imlec") secimIptal();
  cizim.arac = ad;
  cizim.yapim = null;
  grafikEtkilesimi(ad === "imlec");
  kap.style.cursor = ad === "imlec" ? "" : "crosshair";
  document.querySelectorAll("#araclar [data-arac]").forEach((b) => b.classList.toggle("aktif", b.dataset.arac === ad));
  yenidenCiz();
}

// Yeni çizim için tür bazlı başlangıç. Pozisyon araçları (pozisyon.js) kendi başlatıcısını ekler.
cizim.baslaticilar = {};

kap.addEventListener("pointerdown", (e) => {
  // Menüde ya da tarih kutusunda kalan klavye odağını al; yoksa Delete ve oklar oraya gider.
  if (document.activeElement?.closest?.("input, select, textarea, button")) document.activeElement.blur();
  if (e.button !== 0 || !durum.mumlar || durum.secim) return;
  const { x, y } = fareKonumu(e);
  if (!alanIcinde(x)) return;
  const n = noktaBul(x, y);
  if (!n) return;

  // Bir çizim aracı seçiliyse: yeni çizim
  if (cizim.arac !== "imlec") {
    if (cizim.baslaticilar[cizim.arac]) { cizim.baslaticilar[cizim.arac](n); return; }
    const tur = cizim.turler[cizim.arac];
    if (tur.tek) {
      const c = { id: yeniId(), tur: cizim.arac, n: [n] };
      cizimler().push(c);
      cizim.secili = c.id;
      cizimKaydet();
      aracSec("imlec");
      return;
    }
    if (!cizim.yapim) {
      // İlk nokta. İkinci nokta ya sürükleyip bırakınca ya da ikinci tıklamada konur.
      cizim.yapim = { c: { id: yeniId(), tur: cizim.arac, n: [n, { ...n }] }, basX: x, basY: y };
      grafikEtkilesimi(false);
    } else {
      yapimiBitir(n);
    }
    yenidenCiz();
    return;
  }

  // İmleç: seç ya da sürüklemeye başla
  const hit = isabetBul(x, y);
  if (hit) {
    cizim.secili = hit.c.id;
    if (hit.c.kilitli || (hit.tutamak === "govde" && cizim.turler[hit.c.tur].govdeSabit)) { yenidenCiz(); return; }
    cizim.surukle = { c: hit.c, tutamak: hit.tutamak, bas: n, kopya: hit.c.n.map((p) => ({ ...p })) };
    grafikEtkilesimi(false);
    kap.setPointerCapture(e.pointerId);
  } else {
    cizim.secili = null;
  }
  yenidenCiz();
});

function yapimiBitir(n) {
  const c = cizim.yapim.c;
  c.n[1] = n;
  cizimler().push(c);
  cizim.secili = c.id;
  cizimKaydet();
  aracSec("imlec");
}

kap.addEventListener("pointermove", (e) => {
  if (!durum.mumlar || durum.secim) return;
  const { x, y } = fareKonumu(e);
  const n = noktaBul(x, y);

  if (cizim.yapim && n) { cizim.yapim.c.n[1] = n; yenidenCiz(); return; }

  if (cizim.surukle && n) {
    const s = cizim.surukle, c = s.c;
    if (s.tutamak === "govde") {
      // Bütün çizimi kaydır: zamanı mantıksal indeks farkı kadar, fiyatı fiyat farkı kadar.
      const dl = zamandanMantiksal(n.t) - zamandanMantiksal(s.bas.t), dp = n.p - s.bas.p;
      c.n = s.kopya.map((p) => ({ t: mantiksaldanZamana(zamandanMantiksal(p.t) + dl), p: p.p + dp }));
    } else {
      const { ti, pi } = s.tutamak;
      if (ti != null) c.n[ti].t = n.t;
      if (pi != null) c.n[pi].p = n.p;
    }
    cizim.turler[c.tur].surukleSonrasi?.(c);
    yenidenCiz();
    return;
  }

  if (cizim.arac === "imlec") {
    const hit = isabetBul(x, y);
    kap.style.cursor = imlecSekli(hit);
    const uzerinde = hit?.c.id ?? null;
    if (uzerinde !== cizim.uzerinde) { cizim.uzerinde = uzerinde; yenidenCiz(); }
  }
});

kap.addEventListener("pointerleave", () => {
  if (cizim.uzerinde && !cizim.surukle) { cizim.uzerinde = null; yenidenCiz(); }
});

kap.addEventListener("pointerup", (e) => {
  if (cizim.yapim) {
    // Sürükle-bırak ile çizildiyse burada bitir; tıklandıysa (fare kıpırdamadıysa) ikinci tıklamayı bekle.
    const { x, y } = fareKonumu(e);
    if (uzaklik(x, y, cizim.yapim.basX, cizim.yapim.basY) > 5) {
      const n = noktaBul(x, y);
      if (n) yapimiBitir(n);
    }
    return;
  }
  if (cizim.surukle) {
    const c = cizim.surukle.c;
    cizim.surukle = null;
    cizim.turler[c.tur].birakinca?.(c);
    cizimKaydet();
    grafikEtkilesimi(cizim.arac === "imlec");
    yenidenCiz();
  }
});

// ─── Klavye ──────────────────────────────────────────────────────────────────
document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, select, textarea")) return;
  if (e.key === "Escape") {
    cizim.secili = null;
    aracSec("imlec");
  } else if ((e.key === "Delete" || e.key === "Backspace") && cizim.secili) {
    e.preventDefault();
    cizimSil(seciliCizim());
  }
});

// ─── Silme ───────────────────────────────────────────────────────────────────
// Delete tuşu, sağ tık ve çubuktaki Sil düğmesi buraya gelir. Tür kendi kuralını ekleyebilir:
// silmeOnayi(c) → soru metni (onay istenir) ya da null; silinince(c) → temizlik (pozisyon.js).
function cizimSil(c) {
  if (!c) return;
  const tur = cizim.turler[c.tur];
  const soru = tur?.silmeOnayi?.(c);
  if (soru && !confirm(soru)) return;
  cizim.depo[durum.parite] = cizimler().filter((x) => x.id !== c.id);
  if (cizim.secili === c.id) cizim.secili = null;
  cizimKaydet();
  tur?.silinince?.(c);
  yenidenCiz();
}

// Çift tık: türün ayarı varsa (Fibonacci) ayar penceresi açılır.
kap.addEventListener("dblclick", (e) => {
  const { x, y } = fareKonumu(e);
  const hit = durum.mumlar && !durum.secim && isabetBul(x, y);
  if (hit && cizim.turler[hit.c.tur]?.ayarlar) cizim.turler[hit.c.tur].ayarlar(hit.c);
});

// Sağ tık: altındaki çizimi siler. Çizim yoksa tarayıcının menüsü açılmasın, o kadar.
kap.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  if (!durum.mumlar || cizim.yapim || cizim.surukle || durum.secim) return;
  const { x, y } = fareKonumu(e);
  const hit = isabetBul(x, y);
  if (hit) cizimSil(hit.c);
});

// ─── Seçili çizim çubuğu ─────────────────────────────────────────────────────
// Grafiğin üst ortasında: çizimin adı, (varsa) ayarları, Sil. Yalnızca seçim değişince yeniden yazılır.
const TUR_ADI = { yatay: "Yatay çizgi", kutu: "Dikdörtgen", fib: "Fibonacci", long: "Long", short: "Short", avwap: "Çapalı VWAP" };
let cubukDurumu = "";
function cubukGuncelle() {
  const c = cizim.surukle || cizim.yapim ? null : seciliCizim();
  const d = c ? `${c.id}|${c.durum || ""}|${c.kilit || ""}` : "";
  if (d === cubukDurumu) return;
  cubukDurumu = d;
  const el = $("#cizim-cubugu");
  el.classList.toggle("hidden", !c);
  el.classList.toggle("flex", !!c);
  if (!c) return;
  const tur = cizim.turler[c.tur];
  const ek = c.durum === "acik" ? " · açık işlem" : c.durum === "kapali" ? " · kapandı" : "";
  const silYazi = c.durum === "acik" ? "İptal et" : "Sil";
  el.innerHTML = `<span class="mr-1 text-base-content/70">${TUR_ADI[c.tur] || c.tur}${ek}</span>` +
    (tur?.ayarlar ? `<button type="button" class="btn btn-ghost btn-xs" data-cubuk="ayar">Ayarlar</button>` : "") +
    `<button type="button" class="btn btn-ghost btn-xs text-error" data-cubuk="sil"
       title="${c.durum === "kapali" ? "Grafikten siler; defterdeki kayıt kalır" : "Sil (Delete ya da sağ tık)"}">${ikonSvg("sil").replace("size-5", "size-4")} ${silYazi}</button>`;
}
$("#cizim-cubugu").addEventListener("click", (e) => {
  const b = e.target.closest("[data-cubuk]");
  const c = seciliCizim();
  if (!b || !c) return;
  if (b.dataset.cubuk === "sil") cizimSil(c);
  else cizim.turler[c.tur].ayarlar(c);
});

// ─── Araç çubuğu ─────────────────────────────────────────────────────────────
const IKON = {
  imlec: '<path d="M5 3l12 6.5-5.2 1.3L9.5 16z" fill="currentColor"/>',
  yatay: '<path d="M2 10h16" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10" r="2" fill="currentColor"/>',
  kutu: '<rect x="3.5" y="5" width="13" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  fib: '<path d="M3 4h14M3 8h14M3 12h14M3 16h14" stroke="currentColor" stroke-width="1.3"/><path d="M4 16L16 4" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2"/>',
  long: '<path d="M3 10h14" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="3" width="14" height="7" fill="#089981" opacity=".55"/><rect x="3" y="10" width="14" height="5" fill="#f23645" opacity=".55"/>',
  short: '<path d="M3 10h14" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="10" width="14" height="7" fill="#089981" opacity=".55"/><rect x="3" y="5" width="14" height="5" fill="#f23645" opacity=".55"/>',
  sil: '<path d="M5 6h10M8 6V4.5h4V6M6.5 6l.7 10h5.6l.7-10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  avwap: '<path d="M3 15c3-1 4-6 7-6s4 3 7 1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 12v5M1.5 17h3" stroke="currentColor" stroke-width="1.4"/>',
};
const ARACLAR = [
  ["imlec", "İmleç (Esc)"], ["yatay", "Yatay çizgi"], ["kutu", "Dikdörtgen"], ["fib", "Fibonacci düzeltme (çift tık: ayarlar)"],
  ["avwap", "Çapalı VWAP: başlangıç mumuna tıkla"],
  ["ayrac"], ["long", "Long pozisyon"], ["short", "Short pozisyon"],
];
const ikonSvg = (ad) => `<svg viewBox="0 0 20 20" class="size-5">${IKON[ad]}</svg>`;

function aracCubugu() {
  $("#araclar").innerHTML =
    ARACLAR.map(([ad, baslik]) => ad === "ayrac"
      ? `<div class="my-1 h-px w-6 bg-base-300"></div>`
      : `<button type="button" class="arac" data-arac="${ad}" title="${baslik}" ${cizim.turler[ad] || cizim.baslaticilar[ad] ? "" : "disabled"}>${ikonSvg(ad)}</button>`
    ).join("") +
    `<div class="mt-auto"></div><button type="button" class="arac" id="hepsini-sil" title="Bu paritedeki çizimleri sil">${ikonSvg("sil")}</button>`;
  aracSec(cizim.arac);
}

$("#araclar").addEventListener("dblclick", (e) => {
  if (e.target.closest("[data-arac=fib]")) fibAyarAc();
});

$("#araclar").addEventListener("click", (e) => {
  const b = e.target.closest("[data-arac]");
  if (b) aracSec(b.dataset.arac);
  if (e.target.closest("#hepsini-sil")) {
    // Açık işlem korunur; kapanmış pozisyon kutuları silinebilir (defterdeki kayıt yerinde kalır).
    const silinecek = cizimler().filter((c) => c.durum !== "acik");
    if (!silinecek.length) return;
    if (!confirm(`${durum.parite} üzerindeki ${silinecek.length} çizim silinsin mi?`)) return;
    cizim.depo[durum.parite] = cizimler().filter((c) => c.durum === "acik");
    cizim.secili = null;
    cizimKaydet();
    yenidenCiz();
  }
});

dinleyiciler.kurulum.push(() => { cizim.secili = null; cizim.yapim = null; yenidenCiz(); });
aracCubugu();
