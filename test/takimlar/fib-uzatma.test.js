"use strict";

// Trend tabanlı Fibonacci uzatması (Tur 26): üç tıkla çizim (A, B, C), üçüncü tıkta kendiliğinden biter;
// iki noktada Enter / sağ tık / çift tık kaydetmez; seviye fiyatı C + (B − A) × d; tutamakla taşıma;
// ayar penceresi (türün kendi varsayılanı, Ters çevir yok); düzeltme aracı etkilenmez.
const { DEPO, replayKonumu, ac, yenile, yer, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);
  const liste = () => cizimListesi(s);
  const uzatmalar = async () => (await liste()).filter((c) => c.tur === "fib-uzatma");
  const hal = () => s.calistir(() => ({ arac: cizim.arac, kose: cizim.yapim ? cizim.yapim.c.n.length - 1 : null, secili: cizim.secili }));
  const aracSecildi = () => s.calistir(() => document.querySelector('#araclar [data-arac="fib-uzatma"]').click());
  const yakin = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

  // ─── Araç çubuğu ───────────────────────────────────────────────────────────
  t.esit(await s.calistir(() => {
    const b = document.querySelector('#araclar [data-arac="fib-uzatma"]');
    return b && [b.dataset.ipucu, !!b.querySelector("svg"), b.closest(".cubuk-arac-satiri").previousElementSibling?.querySelector("[data-arac]")?.dataset.arac];
  }), ["Trend tabanlı Fibonacci uzatması", true, "fib"], "araç çubuğunda, Fibonacci düzeltmenin hemen altında");

  // ─── Üç tıkla çizim ────────────────────────────────────────────────────────
  const A = await yer(s, i0 - 60, 0.70), B = await yer(s, i0 - 40, 0.30), C = await yer(s, i0 - 30, 0.50);
  await aracSecildi();
  t.esit((await hal()).arac, "fib-uzatma", "araç seçilir");
  await s.tikla(A.x, A.y);
  await s.tikla(B.x, B.y);
  t.esit([(await hal()).kose, (await uzatmalar()).length], [2, 0], "iki tık: çizim sürüyor, kaydedilmedi");
  await s.tikla(C.x, C.y);
  await s.kare(2);
  let u = await uzatmalar();
  t.esit(u.length, 1, "üçüncü tık çizimi bitirir");
  t.esit(u[0]?.n.map((n) => n.t), [A.t, B.t, C.t], "noktalar A, B, C mumlarına yapışık");
  t.dogru(u[0] && [A, B, C].every((k, j) => yakin(u[0].n[j].p, k.p)), "noktaların fiyatları tıklanan yerler");
  let h = await hal();
  t.esit([h.arac, h.kose, h.secili === u[0]?.id], ["imlec", null, true], "bitince imlece dönülür, çizim seçili");

  // ─── Seviye fiyatı ─────────────────────────────────────────────────────────
  const id = u[0].id;
  const fiyatlar = await s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id);
    return [0, 0.618, 1, 1.618].map((d) => fuFiyati(c, d));
  }, id);
  const fark = B.p - A.p;
  t.dogru([0, 0.618, 1, 1.618].every((d, k) => yakin(fiyatlar[k], C.p + fark * d)), `seviye fiyatı C + (B − A) × d (${fiyatlar.map((x) => x.toFixed(2)).join(", ")})`);
  t.esit(await s.calistir(() => fibSeviyeleri(fibAyar("fib-uzatma")).map(([d]) => d)), [0, 0.382, 0.618, 1, 1.272, 1.618, 2, 2.618], "varsayılan açık seviyeler");

  // Çizim gerçekten bir şey çiziyor ve çizgisinden tutuluyor.
  const izler = await s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id), sanal = fuSanal(c);
    const y1 = yHesapla(fuFiyati(c, 1)), xs = xHesapla(sanal.n[1].t), xe = xHesapla(sanal.n[0].t);
    return { isabet: cizim.turler["fib-uzatma"].isabet(c, (xs + xe) / 2, y1), bos: cizim.turler["fib-uzatma"].isabet(c, xs - 200, y1 - 3), sagda: xe > xs };
  }, id);
  t.esit(izler, { isabet: "govde", bos: null, sagda: true }, "seviye çizgisi tutulur, seviyeler C'den sağa uzanır, boş yer tutulmaz");

  // ─── Tutamakla taşıma ──────────────────────────────────────────────────────
  const Cx = await s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id), r = document.querySelector("#grafik").getBoundingClientRect();
    return { x: Math.round(r.left + xHesapla(c.n[2].t)), y: Math.round(r.top + yHesapla(c.n[2].p)) };
  }, id);
  const C2 = await yer(s, i0 - 25, 0.60);
  await s.surukle(Cx.x, Cx.y, C2.x, C2.y);
  await s.kare(2);
  u = await uzatmalar();
  t.esit([u[0].n[2].t, u[0].n[0].t, u[0].n[1].t], [C2.t, A.t, B.t], "C tutamağı sürüklenince yalnız C taşınır");

  // ─── Bitirmeden vazgeçme yolları ───────────────────────────────────────────
  const P1 = await yer(s, i0 - 90, 0.65), P2 = await yer(s, i0 - 80, 0.35);
  for (const [ad, bitir] of [
    ["Enter", () => s.tus("Enter")],
    ["sağ tık", () => s.sagTikla(P2.x + 40, P2.y + 40)],
    ["Esc", () => s.tus("Escape")],
  ]) {
    await aracSecildi();
    await s.tikla(P1.x, P1.y);
    await s.tikla(P2.x, P2.y);
    await bitir();
    await s.kare(2);
    t.esit([(await uzatmalar()).length, (await hal()).kose], [1, null], `iki noktada ${ad}: kaydedilmez`);
  }
  await aracSecildi();
  await s.tikla(P1.x, P1.y);
  await s.tikla(P2.x, P2.y);
  await s.tikla(P2.x, P2.y);      // B'nin üstüne yeniden tık: polyline'daki gibi bitirmez (3 nokta gerekir)
  t.esit([(await uzatmalar()).length, (await hal()).kose], [1, 2], "B'nin üstüne tık bitirmez, çizim sürer");
  await s.tus("Escape");

  // ─── Ayar penceresi ────────────────────────────────────────────────────────
  await s.calistir((id) => { cizim.secili = id; turCagir(cizim.depo.BTCUSDT.find((x) => x.id === id), "ayarlar"); }, id);
  await s.kare(2);
  t.esit(await s.calistir(() => {
    const p = document.querySelector(".fib-pencere");
    return p && [p.dataset.fibTur, p.dataset.fibHedef, !!p.querySelector('[data-fib="ters"]'), p.querySelectorAll("[data-fib-satir]").length];
  }), ["fib-uzatma", "cizim", false, 13], "çift tık penceresi: uzatmanın kendi seviyeleri (13), Ters çevir yok");
  // Bir seviyeyi kapat: yalnız bu çizimin stiline yazılır, düzeltmenin varsayılanı değişmez.
  await s.calistir(() => document.querySelector('.fib-pencere [data-fib-satir] [data-fib="acik"] input').click());
  await s.kare();
  t.esit(await s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id);
    return [c.stil.seviyeler.find((x) => x.d === 0).acik, ayar.stil?.fib ?? null, ayar.stil?.["fib-uzatma"] ?? null];
  }, id), [false, null, null], "ayar o çizime yazılır; varsayılanlara dokunulmaz");
  await s.calistir(() => document.querySelector('.fib-pencere [data-fib="tamam"]').click());

  // ─── Kalıcılık ve düzeltme aracı ───────────────────────────────────────────
  await yenile(s);
  u = await uzatmalar();
  t.esit([u.length, u[0]?.n.length, u[0]?.stil?.seviyeler?.find((x) => x.d === 0)?.acik], [1, 3, false], "yenilemeden sonra çizim ve stili yerinde");
  t.esit(await s.calistir(() => [cizim.turler.fib.nokta, cizim.turler.fib.enCok ?? null, fibAyar().seviyeler.length]), [2, null, 11], "Fibonacci düzeltme değişmedi (iki nokta, 11 seviye)");
};
