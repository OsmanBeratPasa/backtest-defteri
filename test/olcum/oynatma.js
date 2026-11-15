"use strict";

// Oynatma ölçümü. Takım değildir; elle çalıştırılır:
//
//   node test/kos.js test/olcum/oynatma.js
//
// Her hız kademesinde replay birkaç saniye oynatılır (4h, sabit tarih). Sayfanın kendi saatiyle:
//   aralık      art arda iki mumun açıldığı anlar arasındaki süre: ortalama, en büyük sapma (hedef aralığa göre)
//   kayma       ilk ve son mum arasındaki gerçek süre − (mum sayısı − 1) × hedef aralık; mum başına
//   kare düşmesi iki karenin arasında birden çok mum açıldıysa, aradakiler hiç çizilmeden geçmiştir
// Sonra arka plan: 1× hızda oynarken sekme arkaya alınır (başka sekme öne gelir), 5 sn beklenir, geri getirilir:
// arkadayken kaç mum açıldı, öne dönünce ilk yarım saniyede kaç mum birden açıldı (birikmiş adımlar).
// Hız seçenekleri sayfadan okunur: Tur 7'den beri alt şeritteki kaydırıcı (#hiz, değeri HIZ_KADEMELERI'nin sırası);
// önceki sürümlerde <select id="hiz"> (değer 10'dan büyükse milisaniye, değilse 1× = 400 ms'nin katı).
const { replayKonumu, ac } = require("../takimlar/_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { "backtest-replay-konum": replayKonumu() });
  const yaz = (x, b = 1) => (x == null ? "—" : x.toFixed(b).replace(".", ","));
  // OYNATMA_EK=50,30: seçiciye ölçüm için fazladan seçenek (eski sürümü yüksek hızda denemek için; değer ms ya da kat).
  if (process.env.OYNATMA_EK) {
    await s.calistir((ek) => { for (const v of ek) document.querySelector("#hiz").insertAdjacentHTML("beforeend", `<option value="${v}">ek ${v}</option>`); },
      process.env.OYNATMA_EK.split(","));
  }
  const kaydirici = await s.calistir(() => document.querySelector("#hiz").type === "range");
  const secenekler = await s.calistir(() => (document.querySelector("#hiz").type === "range"
    ? HIZ_KADEMELERI.map((k) => [String(k), k.toLocaleString("tr-TR") + "×"])
    : [...document.querySelectorAll("#hiz option")].map((o) => [o.value, o.textContent.trim()])));
  t.bilgi(`hız seçenekleri: ${secenekler.map(([v, a]) => `${a} (${v})`).join(" · ")}`);

  // Ölçüm kancası: her "mum" olayında an ve indeks; her karede an ve indeks.
  await s.calistir(() => {
    window.__oy = { mum: [], kare: [], acik: false };
    olay.dinle("mum", () => window.__oy.mum.push([performance.now(), durum.i, document.visibilityState]), "olcum");
    const dongu = (ts) => { if (window.__oy.acik) window.__oy.kare.push([performance.now(), durum.i]); requestAnimationFrame(dongu); };
    requestAnimationFrame(dongu);
  });
  const oynat = (deger) => s.calistir((d, kay) => {
    const h = document.querySelector("#hiz");
    h.value = kay ? String(HIZ_KADEMELERI.indexOf(Number(d))) : d;
    h.dispatchEvent(new Event(kay ? "input" : "change", { bubbles: true }));
    window.__oy.mum = []; window.__oy.kare = []; window.__oy.acik = true;
    if (document.querySelector("#oynat").dataset.oynuyor !== "1") document.querySelector("#oynat").click();
  }, deger, kaydirici);
  const durdurVeOku = () => s.calistir(() => {
    if (document.querySelector("#oynat").dataset.oynuyor === "1") document.querySelector("#oynat").click();
    window.__oy.acik = false;
    return { mum: window.__oy.mum, kare: window.__oy.kare };
  });

  for (const [deger, ad] of secenekler) {
    const hedef = Number(deger) > 10 ? Number(deger) : 400 / Number(deger);
    const sure = Math.max(3000, 12 * hedef);
    await oynat(deger);
    await s.bekle(sure);
    const { mum, kare } = await durdurVeOku();
    const zaman = mum.map((m) => m[0]);
    const aralik = zaman.slice(1).map((z, k) => z - zaman[k]);
    const ort = aralik.reduce((a, b) => a + b, 0) / aralik.length;
    const sapma = Math.max(...aralik.map((a) => Math.abs(a - hedef)));
    const kayma = (zaman.at(-1) - zaman[0] - (zaman.length - 1) * hedef) / Math.max(1, zaman.length - 1);
    let dusen = 0;
    for (let k = 1; k < kare.length; k++) dusen += Math.max(0, kare[k][1] - kare[k - 1][1] - 1);
    t.bilgi(`${ad.padEnd(6)} hedef ${yaz(hedef, 0)} ms: ${mum.length} mum / ${yaz(sure / 1000)} sn · aralık ort. ${yaz(ort)} ms, en büyük sapma ${yaz(sapma)} ms · kayma mum başına ${yaz(kayma, 2)} ms · kare düşmesi (çizilmeden geçen mum) ${dusen}`);
  }

  // Arka plan: 1× (hedef 400 ms).
  const bir = secenekler.find(([v]) => Number(v) === 400 || Number(v) === 1)?.[0] ?? secenekler[1][0];
  await oynat(bir);
  await s.bekle(1200);
  const once = await s.calistir(() => durum.i);
  const diger = await t.sayfa("about:blank");
  await s.bekle(5000);
  const arka = await s.calistir(() => ({ i: durum.i, gorunum: document.visibilityState }));
  await s.cdp("Page.bringToFront");
  const donus = await s.calistir(async () => { const i0 = durum.i; await new Promise((r) => setTimeout(r, 500)); return { i0, i: durum.i }; });
  await durdurVeOku();
  t.bilgi(`arka plan (1×, 5 sn, sekme ${arka.gorunum}): arkadayken ${arka.i - once} mum açıldı (öndeyken ~12 açılırdı); öne dönünce ilk 0,5 sn'de ${donus.i - donus.i0} mum`);
  await diger.kapat();
  t.esit(s.hatalar.filter((h) => !/olcum/.test(h)), [], "sayfada hata yok");
};
module.exports.zamanAsimi = 300000;
