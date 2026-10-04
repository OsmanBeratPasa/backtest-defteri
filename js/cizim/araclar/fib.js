"use strict";

// Fibonacci düzeltme: 1. nokta = seviye 1, 2. nokta = seviye 0 (TradingView'deki yön).
// Dipten tepeye çekilirse 0 tepede, 1 dipte olur; 0,618 "tepeden %61,8 geri çekilme" demek.
// "Ters çevir" ayarı iki noktanın rolünü değiştirir.
//
// Stil (cizimStili(c)): { seviyeler: [{ d, renk, acik }, …], fiyat, dolgu, uzat, ters }. Türün varsayılanı
// FIB_VARSAYILAN; kullanıcının ortak ayarı ayar.stil.fib'te durur ve kendi stili (c.stil) olmayan bütün
// Fibonacci çizimlerine uygulanır. Aşağıdaki ayar penceresi şimdilik bu ortak ayarı düzenler.

// Fibonacci varsayılanı: TradingView'in düzeltme seviyeleri ve renkleri, açık. Uzatma seviyeleri
// (hedef için) hazır ama kapalı gelir.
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
const FIB_CAPRAZ_RENK = "#787b86"; // iki nokta arasındaki kesikli çizgi

// Eski sürüm ortak Fibonacci ayarını ayar.fib'te tutuyordu; açılışta yeni yerine (ayar.stil.fib) taşınır.
// Kullanıcının seviyeleri ve renkleri kaybolmaz, çizimler aynı görünür.
if (ayar.fib && typeof ayar.fib === "object") {
  const stiller = ayarBolumu("stil");
  if (!stiller.fib) stiller.fib = ayar.fib;
  delete ayar.fib;
}

// Kullanıcının ortak Fibonacci ayarı (yoksa varsayılanın kopyasıyla başlar).
function fibAyar() {
  const stiller = ayarBolumu("stil");
  if (!stiller.fib || typeof stiller.fib !== "object" || !Array.isArray(stiller.fib.seviyeler)) stiller.fib = structuredClone(FIB_VARSAYILAN);
  return stiller.fib;
}
// Açık seviyeler, küçükten büyüğe: [[değer, renk], …]. a: stil (verilmezse ortak ayar).
const fibSeviyeleri = (a = fibAyar()) => (Array.isArray(a.seviyeler) ? a.seviyeler : FIB_VARSAYILAN.seviyeler)
  .filter((s) => s && s.acik && isFinite(s.d)).sort((x, y) => x.d - y.d).map((s) => [s.d, s.renk]);

function fibFiyati(c, seviye, a = fibAyar()) {
  const [bir, sifir] = a.ters ? [c.n[1].p, c.n[0].p] : [c.n[0].p, c.n[1].p];
  return sifir + (bir - sifir) * seviye;
}

cizim.turEkle("fib", {
  ad: "Fibonacci",
  aracAdi: "Fibonacci düzeltme",
  ikon: '<path d="M3 4h14M3 8h14M3 12h14M3 16h14" stroke="currentColor" stroke-width="1.3"/><path d="M4 16L16 4" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2"/>',
  tus: "F",
  sira: 40,
  ipucuEk: "Çift tık: ayarlar",
  nokta: 2,
  varsayilanStil: FIB_VARSAYILAN,
  tutamaklar: (c) => [tut(c, 0, 0), tut(c, 1, 1)],
  ciz(ctx, c, boyut, secili, a) {
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
    if (x1 == null || x2 == null) return;
    const seviyeler = fibSeviyeleri(a);
    const sol = Math.min(x1, x2), sag = a.uzat ? boyut.width : Math.max(x1, x2);
    // Seviyeler arası hafif dolgu
    for (let k = 0; a.dolgu && k < seviyeler.length - 1; k++) {
      const ya = yHesapla(fibFiyati(c, seviyeler[k][0], a)), yb = yHesapla(fibFiyati(c, seviyeler[k + 1][0], a));
      if (ya == null || yb == null) continue;
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = seviyeler[k + 1][1];
      ctx.fillRect(sol, ya, sag - sol, yb - ya);
      ctx.globalAlpha = 1;
    }
    // Çapraz kesikli çizgi: iki nokta arasındaki hareket
    const y1 = yHesapla(c.n[0].p), y2 = yHesapla(c.n[1].p);
    if (y1 != null && y2 != null) {
      ctx.setLineDash([4, 4]); ctx.strokeStyle = FIB_CAPRAZ_RENK; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.font = "11px system-ui, sans-serif";
    ctx.textBaseline = "bottom";
    for (const [seviye, renk] of seviyeler) {
      const fiyat = fibFiyati(c, seviye, a);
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
    const a = cizimStili(c);
    const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
    const ys = [...fibSeviyeleri(a).map(([s]) => s), 0, 1].map((s) => yHesapla(fibFiyati(c, s, a))).filter((v) => v != null);
    if (x1 == null || x2 == null || !ys.length) return null;
    const icinde = x >= Math.min(x1, x2) - YAKINLIK && x <= Math.max(x1, x2) + YAKINLIK &&
                   y >= Math.min(...ys) - YAKINLIK && y <= Math.max(...ys) + YAKINLIK;
    return icinde ? "govde" : null;
  },
});

// ─── Fibonacci ayar penceresi ────────────────────────────────────────────────
// Ortak ayarı (ayar.stil.fib) düzenler. Her değişiklik anında uygulanır ve kaydedilir; ayrı bir "Kaydet"
// düğmesi yok.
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

dinle("#fib-satirlar", "input", (e) => {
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
}, "fib");
dinle("#fib-satirlar", "click", (e) => {
  if (e.target.closest("[data-fib]")?.dataset.fib !== "sil") return;
  fibAyar().seviyeler.splice(Number(e.target.closest("[data-fib-satir]").dataset.fibSatir), 1);
  fibSatirlari();
  fibDegisti();
}, "fib");
dinle("#fib-ekle", "click", () => {
  fibAyar().seviyeler.push({ d: 0.705, renk: "#00bcd4", acik: true });
  fibSatirlari();
  fibDegisti();
  const son = $("#fib-satirlar").lastElementChild.querySelector("[data-fib=d]");
  son.focus(); son.select();
}, "fib");
dinle("#fib-sifirla", "click", () => {
  ayarBolumu("stil").fib = structuredClone(FIB_VARSAYILAN);
  fibAyarAc();
  fibDegisti();
}, "fib");
dinle("#fib-secenekler", "change", (e) => {
  const ad = e.target.dataset.fibSecenek;
  if (!ad) return;
  fibAyar()[ad] = e.target.checked;
  fibDegisti();
}, "fib");

modulHazir("fib");
