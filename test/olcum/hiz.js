"use strict";

// Hız ölçümü. Takım değildir ("bütün takımlar"a girmez); elle çalıştırılır:
//
//   node test/kos.js test/olcum/hiz.js
//
// Ölçülenler (hepsi sayfanın içinde performance.now() ile; her biri birkaç kez, ortanca yazılır):
//   1. Zaman dilimi geçişi (4h → 15m, veri bellekte): tıklamadan grafiğin çizildiği karenin sonuna kadar.
//   2. Replay'de mum başına süre (15m): → tuşunun işlenmesi (JS) ve o mumun çizildiği kare.
//   3. 20 çizim varken fare hareketi başına: fare dinleyicileri (JS) ve yeniden çizim (kare).
// "Kare" süresi şöyle ölçülür: işten ÖNCE bir requestAnimationFrame (A), işten SONRA bir tane daha (C) istenir;
// grafik kütüphanesi kendi çizimini ikisinin arasında ister, yani aynı karede A, çizim, C sırayla çalışır ve
// C − A çizimin süresidir.
// Sayfanın yalnızca ortak arayüzünü kullanır; dosyalar yeniden bölünse de aynı ölçümü yapar (önce/sonra karşılaştırması).
const { DEPO, SAAT, replayKonumu, ac } = require("../takimlar/_yardimci");

module.exports = async (t) => {
  const S = 14400, T = (k) => SAAT - k * S;
  // 20 çizim, hepsi ekranda (son 150 mum): 6 yatay, 4 kutu, 3 Fibonacci, 4 polyline (2'si kapalı), 3 çapalı VWAP.
  const cizimler = [];
  for (let k = 0; k < 6; k++) cizimler.push({ id: `y${k}`, tur: "yatay", n: [{ t: T(20 + 10 * k), p: 41000 + 900 * k }] });
  for (let k = 0; k < 4; k++) cizimler.push({ id: `k${k}`, tur: "kutu", n: [{ t: T(140 - 30 * k), p: 42000 + 700 * k }, { t: T(125 - 30 * k), p: 43000 + 700 * k }] });
  for (let k = 0; k < 3; k++) cizimler.push({ id: `f${k}`, tur: "fib", n: [{ t: T(110 - 35 * k), p: 41500 + 500 * k }, { t: T(95 - 35 * k), p: 44500 + 500 * k }] });
  for (let k = 0; k < 4; k++) cizimler.push({ id: `p${k}`, tur: "polyline", ...(k % 2 ? { kapali: true } : {}),
    n: [0, 1, 2, 3, 4].map((v) => ({ t: T(145 - 35 * k - 6 * v), p: 43500 + 400 * k + (v % 2 ? 900 : 0) })) });
  for (let k = 0; k < 3; k++) cizimler.push({ id: `a${k}`, tur: "avwap", n: [{ t: T(130 - 45 * k), p: 43000 }] });

  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: cizimler } });
  // Ölçüm penceresi Tur 6'daki gibi 1400×900 (takımlar Tur 7'den beri 1680×980 açar): önce/sonra aynı koşulda ölçülsün.
  // Karenin süresi sayfanın boyanan alanıyla büyür; pencere farkı ölçülen farkın kendisi olurdu.
  await s.boyut(1400, 900);
  await s.kare(4);
  t.esit(await s.calistir(() => cizim.depo.BTCUSDT.length), 20, "20 çizim yüklendi");
  const ortanca = (d) => [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)];
  const yaz = (x) => x.toFixed(2).replace(".", ",");
  const bosKare = () => s.kare(3);

  // ─── 1. Zaman dilimi geçişi ────────────────────────────────────────────────
  // İlk geçiş veri dosyasını okur (ayrı yazılır); sonrakiler bellekten.
  const ilk = await s.calistir(async () => {
    const t0 = performance.now();
    document.querySelector('#zd-secici input[value="15m"]').click();
    while (!(durum.zd === "15m" && window.VERI?.BTCUSDT_15m === durum.mumlar)) await new Promise((r) => setTimeout(r, 1));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return performance.now() - t0;
  });
  const gecis = (zd) => s.calistir(async (zd) => {
    let tA = 0, tC = 0;
    const t0 = performance.now();
    requestAnimationFrame(() => { tA = performance.now(); });
    document.querySelector(`#zd-secici input[value="${zd}"]`).click();
    for (let k = 0; k < 20 && durum.zd !== zd; k++) await null; // veri bellekte: devamı mikro görevde biter
    if (durum.zd !== zd) throw new Error("geçiş bitmedi");
    const js = performance.now() - t0;
    await new Promise((r) => requestAnimationFrame(() => { tC = performance.now(); r(); }));
    return { js, kare: tC - tA };
  }, zd);
  const gecisler = [];
  for (let k = 0; k < 7; k++) {
    await bosKare();
    await gecis("4h");
    await bosKare();
    gecisler.push(await gecis("15m"));
  }
  const g15 = { js: ortanca(gecisler.map((x) => x.js)), kare: ortanca(gecisler.map((x) => x.kare)) };

  // ─── 2. Replay'de mum başına (15m) ─────────────────────────────────────────
  await bosKare();
  const mumJs = await s.calistir(() => {
    const N = 500, t0 = performance.now();
    for (let k = 0; k < N; k++) document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    return (performance.now() - t0) / N;
  });
  await bosKare();
  const mumKare = await s.calistir(async () => {
    const d = [];
    for (let k = 0; k < 80; k++) {
      let tA = 0, tC = 0, js = 0;
      requestAnimationFrame(() => { tA = performance.now(); });
      const t0 = performance.now();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      js = performance.now() - t0;
      await new Promise((r) => requestAnimationFrame(() => { tC = performance.now(); r(); }));
      d.push(js + (tC - tA));
    }
    return d;
  });

  // ─── 2b. Bir mum geri (15m; Tur 6'dan beri, sayfada geri() yoksa atlanır) ──
  // Geri alma veriyi "kurulum" olayıyla baştan kurar (göstergeler yeniden hesaplar): ileri adımdan pahalıdır.
  await bosKare();
  const geriKare = await s.calistir(async () => {
    if (typeof geri !== "function") return null;
    const d = [];
    for (let k = 0; k < 40; k++) {
      let tA = 0, tC = 0;
      requestAnimationFrame(() => { tA = performance.now(); });
      const t0 = performance.now();
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      const js = performance.now() - t0;
      await new Promise((r) => requestAnimationFrame(() => { tC = performance.now(); r(); }));
      d.push([js, js + (tC - tA)]);
    }
    return d;
  });

  // ─── 3. 20 çizimle fare hareketi (4h, çizimler ekranda) ────────────────────
  await bosKare();
  await gecis("4h");
  await bosKare();
  const fare = await s.calistir(async () => {
    const r = document.querySelector("#grafik").getBoundingClientRect();
    const js = [], kare = [];
    // Kütüphane fare hareketini ancak fare "içeri girdikten" sonra dinler (mouseenter köpürmez: her ataya ayrıca).
    for (let el = document.elementFromPoint(r.left + 40, r.top + 120); el && el !== document.body; el = el.parentElement) {
      el.dispatchEvent(new MouseEvent("mouseenter", { clientX: r.left + 40, clientY: r.top + 120, view: window }));
    }
    for (let k = 0; k < 240; k++) {
      // Grafiğin içinde çapraz gezinen bir yol: çizimlerin üstünden geçer.
      const x = r.left + 40 + ((k * 5) % (r.width - 140)), y = r.top + 120 + ((k * 37) % 420);
      const hedef = document.elementFromPoint(x, y);
      let tA = 0, tC = 0;
      requestAnimationFrame(() => { tA = performance.now(); });
      const t0 = performance.now();
      const ortak = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window };
      hedef.dispatchEvent(new PointerEvent("pointermove", { ...ortak, pointerId: 1, pointerType: "mouse", isPrimary: true }));
      hedef.dispatchEvent(new MouseEvent("mousemove", ortak));
      js.push(performance.now() - t0);
      await new Promise((rr) => requestAnimationFrame(() => { tC = performance.now(); rr(); }));
      kare.push(tC - tA);
    }
    return { js, kare, ustunde: cizim.uzerinde };
  });

  t.bilgi(`15m'e geçiş, ilk (veri dosyası okunur): ${yaz(ilk)} ms`);
  t.bilgi(`15m'e geçiş (veri bellekte): JS ${yaz(g15.js)} ms + çizim karesi ${yaz(g15.kare)} ms = ${yaz(g15.js + g15.kare)} ms`);
  t.bilgi(`replay'de mum başına (15m): JS ${yaz(mumJs)} ms; mum + çizildiği kare ${yaz(ortanca(mumKare))} ms`);
  if (geriKare) t.bilgi(`replay'de bir mum geri (15m, ←): JS ${yaz(ortanca(geriKare.map((x) => x[0])))} ms; geri + çizildiği kare ${yaz(ortanca(geriKare.map((x) => x[1])))} ms`);
  t.bilgi(`20 çizimle fare hareketi başına: dinleyiciler ${yaz(ortanca(fare.js))} ms + yeniden çizim karesi ${yaz(ortanca(fare.kare))} ms = ${yaz(ortanca(fare.js) + ortanca(fare.kare))} ms`);
  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 300000;
