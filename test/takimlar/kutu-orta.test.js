"use strict";

// Tur 19: dikdörtgenin orta çizgisi (%50). Çubuktaki anahtar açar/kapatır, çizgi iki fiyatın ortasında çizilir,
// fiyat ekseninde etiketlenir, yenilemede kalır, "Varsayılan yap" ile yeni kutulara geçer.
const { DEPO, replayKonumu, ac, yenile, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  let s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const kutu = await s.calistir(() => {
    const m = durum.mumlar, i = durum.i, k = m[i - 20][4];
    return { id: "k1", tur: "kutu", n: [{ t: m[i - 40][0], p: k * 1.01 }, { t: m[i - 20][0], p: k * 0.99 }] };
  });
  s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [kutu] } });

  // Kutuyu seç: çubukta orta çizgi anahtarı.
  await s.calistir(() => { cizim.secili = "k1"; yenidenCiz(); });
  await s.kare(3);
  const dugme = () => s.calistir(() => {
    const b = [...document.querySelectorAll("#cizim-ayar button")].find((x) => (x.getAttribute("aria-label") || x.dataset.ipucu || "").startsWith("Orta çizgi"));
    return b ? { var: true, basili: b.classList.contains("bl-aktif") } : { var: false };
  });
  t.esit(await dugme(), { var: true, basili: false }, "seçili kutunun çubuğunda orta çizgi anahtarı, kapalı");
  t.esit(await s.calistir(() => cizim.turler.kutu.eksen(cizimler()[0])), null, "kapalıyken eksende etiket yok");

  await s.calistir(() => {
    const b = [...document.querySelectorAll("#cizim-ayar button")].find((x) => (x.getAttribute("aria-label") || "").startsWith("Orta çizgi"));
    b.click();
  });
  await s.kare(3);
  t.esit((await dugme()).basili, true, "anahtara basınca açılır");
  t.esit((await cizimListesi(s))[0].stil?.orta, true, "kutunun stiline yazılır");
  const e = await s.calistir(() => { const c = cizimler()[0]; return [cizim.turler.kutu.eksen(c).p, (c.n[0].p + c.n[1].p) / 2]; });
  t.esit(e[0], e[1], "eksen etiketi iki fiyatın ortası (%50)");

  // Çizim: katmanın çizdiği karede ortadaki y'de bir çizgi ve "%50 …" yazısı.
  await s.calistir(() => {
    window.__orta = { bulundu: false, yazi: null };
    const c = cizimler()[0], y = yHesapla((c.n[0].p + c.n[1].p) / 2);
    const o = { moveTo: CanvasRenderingContext2D.prototype.moveTo, fillText: CanvasRenderingContext2D.prototype.fillText };
    CanvasRenderingContext2D.prototype.moveTo = function (x, yy) { if (Math.abs(yy - y) <= 1.5) window.__orta.bulundu = true; return o.moveTo.call(this, x, yy); };
    CanvasRenderingContext2D.prototype.fillText = function (m, ...a) { if (String(m).startsWith("%50")) window.__orta.yazi = String(m); return o.fillText.call(this, m, ...a); };
    window.__ortaGeri = () => Object.assign(CanvasRenderingContext2D.prototype, o);
    yenidenCiz();
  });
  await s.kare(4);
  const ciz = await s.calistir(() => { window.__ortaGeri(); return window.__orta; });
  t.esit(ciz.bulundu, true, "orta çizgi kutunun %50 seviyesinde çizilir");
  t.dogru(/^%50 {2}\d/.test(ciz.yazi || ""), `sağ ucunda %50 ve fiyat yazar (${ciz.yazi})`);

  // Yenileme: kalır. Tekrar basınca kapanır.
  await yenile(s);
  await s.calistir(() => { cizim.secili = "k1"; yenidenCiz(); });
  await s.kare(3);
  t.esit((await dugme()).basili, true, "yenilemede açık kalır");
  await s.calistir(() => [...document.querySelectorAll("#cizim-ayar button")].find((x) => (x.getAttribute("aria-label") || "").startsWith("Orta çizgi")).click());
  await s.kare(2);
  t.esit([(await dugme()).basili, !!(await cizimListesi(s))[0].stil?.orta], [false, false], "ikinci basış kapatır");

  // Varsayılan: yeni kutular orta çizgiyle başlar.
  await s.calistir(() => varsayilanStilYaz("kutu", { orta: true }));
  t.esit(await s.calistir(() => cizimStili({ tur: "kutu" }).orta), true, "varsayılan yapılınca yeni kutular orta çizgiyle başlar");
};
