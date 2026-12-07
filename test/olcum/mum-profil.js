"use strict";

// Mum başına maliyetin dağılımı (Tur 44). Takım değildir; elle çalıştırılır:
//
//   node test/kos.js test/olcum/mum-profil.js
//
// Replay 15m'de, VWAP ve Rolling VWAP açıkken (oynatma takımının sahnesi) 300 mum → ile açılır. Ölçülenler:
//   "mum" olayının her dinleyicisi (modül adına göre, toplam ve mum başına), olay dışı JS (ilerle: pencere, durum
//   yazımı), mumun çizildiği kare. Hangi parçanın yavaşladığını görmek için; dosyalar bölünse de olay yolu aynıdır.
const { DEPO, replayKonumu, ac, veriBekle } = require("../takimlar/_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.ayar]: { gosterge: { vwap: true, rvwap: true } } });
  await s.boyut(1400, 900);
  await s.calistir(() => document.querySelector('#zd-secici input[value="15m"]').click());
  await veriBekle(s, "BTCUSDT", "15m");
  const sonuc = await s.calistir(async () => {
    const sure = new Map();
    for (const d of olay._liste("mum")) {
      const f = d.f;
      d.f = (...a) => { const t0 = performance.now(); try { return f(...a); } finally { sure.set(d.modul, (sure.get(d.modul) || 0) + performance.now() - t0); } };
    }
    const N = 300, kareler = [], jsler = [];
    for (let k = 0; k < N; k++) {
      let tA = 0, tC = 0;
      await new Promise((r) => requestAnimationFrame(r));
      requestAnimationFrame(() => { tA = performance.now(); });
      const t0 = performance.now();
      ilerle();
      jsler.push(performance.now() - t0);
      await new Promise((r) => requestAnimationFrame(() => { tC = performance.now(); r(); }));
      kareler.push(tC - tA);
    }
    const ort = (d) => d.reduce((a, b) => a + b, 0) / d.length;
    const ortanca = (d) => [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)];
    return {
      js: ort(jsler), kare: ortanca(kareler), kareOrt: ort(kareler),
      dinleyici: [...sure].map(([m, v]) => [m, v / N]).sort((a, b) => b[1] - a[1]),
    };
  });
  const yaz = (x) => x.toFixed(3).replace(".", ",");
  t.bilgi(`mum başına JS (ilerle) ${yaz(sonuc.js)} ms; çizildiği kare ortanca ${yaz(sonuc.kare)} ms, ortalama ${yaz(sonuc.kareOrt)} ms`);
  for (const [m, v] of sonuc.dinleyici) t.bilgi(`  "mum" · ${m}: ${yaz(v)} ms`);
  t.dogru(sonuc.js > 0, "ölçüm yapıldı");
};
