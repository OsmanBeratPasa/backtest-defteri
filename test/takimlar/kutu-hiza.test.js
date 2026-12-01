"use strict";

// Kutu metninin hizası (sol / orta / sağ). Çubuktaki üç düğme stil.metinHiza'yı yazar; metin kutunun ekranda
// görünen kısmına göre hizalanır (kutu ekranın solundan taşsa da metin görünür).
const { DEPO, replayKonumu, ac, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  let s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const kutu = await s.calistir(() => {
    const m = durum.mumlar, i = durum.i, k = m[i - 20][4];
    return { id: "k1", tur: "kutu", n: [{ t: m[i - 40][0], p: k * 1.01 }, { t: m[i - 10][0], p: k * 0.99 }], stil: { metin: "Talep" } };
  });
  s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [kutu] } });
  await s.calistir(() => { cizim.secili = "k1"; yenidenCiz(); });
  await s.kare(3);

  const basili = () => s.calistir(() => [...document.querySelectorAll("#cizim-ayar [data-hiza]")].filter((d) => d.classList.contains("bl-aktif")).map((d) => d.dataset.hiza));
  t.esit(await s.calistir(() => document.querySelectorAll("#cizim-ayar [data-hiza]").length), 3, "çubukta üç hiza düğmesi");
  t.esit(await basili(), ["sol"], "varsayılan: sol basılı");

  // Metnin çizildiği x'i yakala.
  const metinX = () => s.calistir(async () => {
    const o = CanvasRenderingContext2D.prototype.fillText;
    let x = null;
    CanvasRenderingContext2D.prototype.fillText = function (m, xx, ...a) { if (m === "Talep") x = xx; return o.call(this, m, xx, ...a); };
    yenidenCiz();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    CanvasRenderingContext2D.prototype.fillText = o;
    const c = cizimler()[0], x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
    return { x, sol: Math.min(x1, x2), sag: Math.max(x1, x2) };
  });
  const tikla = (h) => s.calistir((h) => document.querySelector(`#cizim-ayar [data-hiza='${h}']`).click(), h);

  const sol = await metinX();
  t.dogru(sol.x != null && sol.x - sol.sol < 12, `sol: metin sol kenarda (${JSON.stringify(sol)})`);
  await tikla("orta"); await s.kare(2);
  t.esit(await basili(), ["orta"], "orta basılı");
  t.esit((await cizimListesi(s))[0].stil?.metinHiza, "orta", "stile yazılır");
  const orta = await metinX();
  t.dogru(orta.x > orta.sol + (orta.sag - orta.sol) * 0.25 && orta.x < (orta.sol + orta.sag) / 2, `orta: metin ortada (${JSON.stringify(orta)})`);
  await tikla("sag"); await s.kare(2);
  const sag = await metinX();
  t.dogru(sag.x > (sag.sol + sag.sag) / 2 && sag.x < sag.sag, `sağ: metin sağ kenarda (${JSON.stringify(sag)})`);
  t.esit((await cizimListesi(s))[0].stil?.metin, "Talep", "metin yerinde");
};
