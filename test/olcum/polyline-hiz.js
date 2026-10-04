"use strict";

// Polyline ve fare hızı ölçümü. Takım değildir; elle çalıştırılır:
//
//   node test/kos.js test/olcum/polyline-hiz.js
//
// Sahne: 30 çizim (8 yatay, 8 kutu, 4 Fibonacci, 6 polyline, 4 çapalı VWAP) + 50 köşeli bir polyline, hepsi ekranda.
// Ölçülenler (150 karenin ortalaması; sayfanın içinde performance.now() ile):
//   1. İmleçteyken fare hareketi (çizimlerin üstünden geçen yol): isabet taraması + yeniden çizim.
//   2. 50 köşeli polyline çizilirken fare hareketi (önizleme çizgisi fareyi izler).
//   3. 50 köşeli polyline'ın bir köşesi sürüklenirken fare hareketi.
// Her biri iki biçimde: kare başına 1 fare olayı ve kare başına 4 fare olayı (hızlı fare; tarayıcı olayları
// kareye toplamadığında). Yazılan süre KARE başınadır: fare dinleyicileri (JS) + o karede yapılan iş (kare).
// "Kare" süresi test/olcum/hiz.js'teki gibi ölçülür: işten önce bir requestAnimationFrame (A), işten sonra bir
// tane daha (C); grafiğin çizimi ve kareye ertelenen işler ikisinin arasında çalışır, C − A onların süresidir.
// Ayrıca kare başına kaç kez "cizim" olayı yayıldığı (yenidenCiz sayısı) yazılır.
// Sayfanın yalnızca ortak arayüzünü ve gerçek fare olaylarını kullanır: önce/sonra karşılaştırması için.
const { DEPO, SAAT, replayKonumu, ac, yer } = require("../takimlar/_yardimci");

module.exports = async (t) => {
  const S = 14400, T = (k) => SAAT - k * S;
  const cizimler = [];
  for (let k = 0; k < 8; k++) cizimler.push({ id: `y${k}`, tur: "yatay", n: [{ t: T(20 + 10 * k), p: 41000 + 700 * k }] });
  for (let k = 0; k < 8; k++) cizimler.push({ id: `k${k}`, tur: "kutu", n: [{ t: T(150 - 17 * k), p: 42000 + 400 * k }, { t: T(140 - 17 * k), p: 43000 + 400 * k }] });
  for (let k = 0; k < 4; k++) cizimler.push({ id: `f${k}`, tur: "fib", n: [{ t: T(110 - 25 * k), p: 41500 + 500 * k }, { t: T(95 - 25 * k), p: 44500 + 500 * k }] });
  for (let k = 0; k < 6; k++) cizimler.push({ id: `p${k}`, tur: "polyline", ...(k % 2 ? { kapali: true } : {}),
    n: [0, 1, 2, 3, 4].map((v) => ({ t: T(145 - 22 * k - 4 * v), p: 43500 + 300 * k + (v % 2 ? 900 : 0) })) });
  for (let k = 0; k < 4; k++) cizimler.push({ id: `a${k}`, tur: "avwap", n: [{ t: T(130 - 30 * k), p: 43000 }] });

  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: cizimler } });
  const i0 = await s.calistir(() => durum.i);
  t.esit(await s.calistir(() => cizim.depo.BTCUSDT.length), 30, "30 çizim yüklendi");
  // Tarayıcının saati 0,1 ms'ye yuvarlar; tek tek süreler bundan küçük olduğu için ortanca değil ortalama yazılır.
  const ort = (d) => d.reduce((a, b) => a + b, 0) / d.length;
  const yaz = (x) => x.toFixed(2).replace(".", ",");

  // Sayfada `kare` kare boyunca, her karede `adet` fare hareketi gönderir. basili: sol düğme basılı (sürükleme).
  const olc = (adet, basili, yol) => s.calistir(async (adet, basili, yol) => {
    const r = document.querySelector("#grafik").getBoundingClientRect();
    let yayin = 0;
    const birak = olay.dinle("cizim", () => { yayin++; }, "olcum");
    const js = [], kare = [];
    const KARE = 150;
    for (let k = 0; k < KARE; k++) {
      let tA = 0, tC = 0;
      requestAnimationFrame(() => { tA = performance.now(); });
      const t0 = performance.now();
      for (let v = 0; v < adet; v++) {
        const a = k * adet + v;
        const x = r.left + yol.x0 + ((a * yol.dx) % yol.w), y = r.top + yol.y0 + ((a * yol.dy) % yol.h);
        const hedef = document.elementFromPoint(x, y);
        const ortak = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window, buttons: basili ? 1 : 0 };
        hedef.dispatchEvent(new PointerEvent("pointermove", { ...ortak, pointerId: 1, pointerType: "mouse", isPrimary: true }));
        hedef.dispatchEvent(new MouseEvent("mousemove", ortak));
      }
      js.push(performance.now() - t0);
      await new Promise((rr) => requestAnimationFrame(() => { tC = performance.now(); rr(); }));
      kare.push(tC - tA);
    }
    birak();
    return { js, kare, yayin: yayin / KARE };
  }, adet, basili, yol);
  const satir = async (ad, basili, yol) => {
    for (const adet of [1, 4]) {
      await s.kare(3);
      const o = await olc(adet, basili, yol);
      t.bilgi(`${ad}, kare başına ${adet} fare olayı: dinleyiciler ${yaz(ort(o.js))} ms + kare ${yaz(ort(o.kare))} ms = ${yaz(ort(o.js) + ort(o.kare))} ms; "cizim" olayı kare başına ${yaz(o.yayin)}`);
    }
  };

  // 50 köşeli polyline: gerçek tıklamalarla çizilir (zikzak), Enter ile biter.
  await s.tus("p");
  const koseler = [];
  for (let k = 0; k < 50; k++) koseler.push(await yer(s, i0 - 150 + 3 * k, k % 2 ? 0.50 : 0.30));
  for (const v of koseler) await s.tikla(v.x, v.y);
  await s.fare("mouseMoved", koseler[49].x + 30, koseler[49].y + 40);
  await s.kare();

  // 2. Çizerken (yapım sürüyor, 50 köşe + önizleme)
  t.esit(await s.calistir(() => cizim.yapim?.c.n.length), 51, "50 köşe çizildi, önizleme noktası fareyi izliyor");
  await satir("polyline çizilirken (50 köşe)", false, { x0: 60, y0: 100, dx: 5, dy: 37, w: 1100, h: 500 });
  await s.tus("Enter");
  t.esit(await s.calistir(() => [cizim.depo.BTCUSDT.length, cizim.depo.BTCUSDT.at(-1).n.length]), [31, 50], "50 köşeli polyline kaydedildi");

  // 1. İmleçte gezinme
  await s.tus("Escape");
  await satir("imleçte gezinme (31 çizim)", false, { x0: 60, y0: 100, dx: 5, dy: 37, w: 1100, h: 500 });

  // 3. Köşe sürükleme: 25. köşeden tutulur, olaylar basılı düğmeyle gönderilir.
  const v = koseler[25];
  await s.fare("mouseMoved", v.x, v.y);
  await s.fare("mousePressed", v.x, v.y, { button: "left", buttons: 1, clickCount: 1 });
  t.esit(await s.calistir(() => !!cizim.surukle), true, "köşe tutuldu");
  await satir("köşe sürüklenirken", true, { x0: 300, y0: 200, dx: 3, dy: 7, w: 400, h: 300 });
  await s.fare("mouseReleased", v.x + 5, v.y + 5, { button: "left", buttons: 0, clickCount: 1 });

  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 300000;
