"use strict";

// Fırça araçları (Tur 25): Fırça (B), Vurgulayıcı, Ok fırçası. Basılı sürükleyince çizilir, bırakınca biter;
// noktalar muma yapışmaz ve sadeleşir; tek tık bir şey çizmez; gövdeden taşınır; stil alanları; yenilemede kalır.
const { DEPO, replayKonumu, ac, yenile, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const g = await s.kutu("#grafik");
  const liste = () => cizimListesi(s);
  const hal = () => s.calistir(() => ({ arac: cizim.arac, secili: cizim.secili, yapim: !!cizim.yapim }));

  // Tur 45: araçlar Şekiller menüsünde (fırça ve vurgulayıcı "Fırçalar", ok fırçası "Oklar" bölümünde); kısayol satırın sağında.
  t.esit(await s.calistir(() => ["firca", "vurgulayici", "ok-firca"].map((a) => {
    const b = document.querySelector(`#arac-menu-sekiller [data-arac="${a}"]`);
    if (!b) return null;
    let baslik = b.closest(".cubuk-arac-satiri").previousElementSibling; // Tur 51: satır, favori yıldızıyla aynı kapta
    while (baslik && !baslik.classList.contains("arac-menu-baslik")) baslik = baslik.previousElementSibling;
    return [b.querySelector(".arac-satir-ad")?.textContent, b.querySelector(".arac-satir-tus")?.textContent ?? null, baslik?.textContent ?? null];
  })), [["Fırça", "B", "Fırçalar"], ["Vurgulayıcı", null, "Fırçalar"], ["Ok fırçası", null, "Oklar"]], "üç fırça aracı Şekiller menüsünde (ok fırçası Oklar bölümünde)");

  // Dalgalı bir yol: başlangıç, ortası, bitiş.
  const x0 = g.x + g.w * 0.3, y0 = g.y + g.h * 0.4;
  async function ciz(arac, kayma = 0) {
    await s.calistir((a) => aracSec(a), arac);
    await s.fare("mousePressed", x0, y0 + kayma, { button: "left", buttons: 1, clickCount: 1 });
    for (let k = 1; k <= 30; k++) await s.fare("mouseMoved", x0 + k * 6, y0 + kayma + Math.sin(k / 3) * 25, { button: "left", buttons: 1 });
    await s.fare("mouseReleased", x0 + 180, y0 + kayma + Math.sin(10) * 25, { button: "left", buttons: 0, clickCount: 1 });
    await s.kare(2);
  }

  await s.tus("b");
  t.esit((await hal()).arac, "firca", "B fırçayı seçer");
  await ciz("firca");
  let l = await liste();
  const F = l[l.length - 1];
  t.dogru(F?.tur === "firca" && F.n.length >= 5 && F.n.length < 31, `fırça çizildi ve sadeleşti (${F?.n.length} nokta)`);
  const h = await hal();
  t.esit([h.arac, h.secili, h.yapim], ["imlec", F.id, false], "bitince imleç, çizim seçili");
  const yapisik = await s.calistir((id) => {
    const c = cizimler().find((x) => x.id === id);
    return c.n.every((n) => durum.mumlar.some((m) => m[0] === n.t));
  }, F.id);
  t.esit(yapisik, false, "noktalar muma yapışmaz");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#cizim-ayar [data-stil-alan]")].map((e) => e.dataset.stilAlan)), ["renk", "kalinlik", "cizgi"], "fırça stil alanları");

  // Tek tık çizmez, araç seçili kalır.
  await s.calistir(() => aracSec("firca"));
  await s.tikla(x0, y0 + 120);
  await s.kare(2);
  t.esit([(await liste()).length, (await hal()).arac], [l.length, "firca"], "tek tık bir şey çizmez");
  await s.tus("Escape");

  await ciz("vurgulayici", 80);
  await ciz("ok-firca", 160);
  l = await liste();
  t.esit(l.slice(-2).map((c) => c.tur), ["vurgulayici", "ok-firca"], "vurgulayıcı ve ok fırçası çizildi");
  t.esit(await s.calistir(() => cizimStili(cizimler().find((c) => c.tur === "vurgulayici")).kalinlik), 12, "vurgulayıcı kalın");

  // Gövdeden taşıma.
  await s.tus("Escape");
  const once = JSON.stringify(F.n);
  const yer = await s.calistir((id) => { const c = cizimler().find((x) => x.id === id); return { x: xHesapla(c.n[0].t), y: yHesapla(c.n[0].p) }; }, F.id);
  await s.surukle(g.x + yer.x, g.y + yer.y, g.x + yer.x + 40, g.y + yer.y + 30);
  await s.kare(2);
  const F2 = (await liste()).find((c) => c.id === F.id);
  t.dogru(JSON.stringify(F2.n) !== once && F2.n.length === F.n.length, "fırça gövdeden taşınır");

  await yenile(s);
  t.esit((await liste()).filter((c) => ["firca", "vurgulayici", "ok-firca"].includes(c.tur)).length, 3, "yenilemede kalır");
};
