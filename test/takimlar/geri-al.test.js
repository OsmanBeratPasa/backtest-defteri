"use strict";

// Çizimlerde geri al / ileri al (js/cizim/geri-al.js): Ctrl+Z taşımayı, silmeyi, eklemeyi geri alır; Ctrl+Y ve
// Ctrl+Shift+Z ileri alır; yeni bir değişiklik ileri alma yığınını boşaltır; geri alınan hâl depoya yazılır;
// yazı kutusundayken çalışmaz; Long/Short (işlem) geri almadan etkilenmez.
const { DEPO, replayKonumu, ac, yer, depoOku, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  await s.kare(3);
  const i0 = await s.calistir(() => durum.i);
  const liste = () => cizimListesi(s);
  const yigin = () => s.calistir(() => [cizimGecmisi.geri.get(cizimAnahtariBul())?.length ?? 0, cizimGecmisi.ileri.get(cizimAnahtariBul())?.length ?? 0]);
  const bekle = () => s.kare(3);
  const ctrl = async (tus, shift = false) => { await s.tus(tus, { ctrl: true, shift }); await bekle(); };

  // ─── Kutu çiz ──────────────────────────────────────────────────────────────
  await s.tus("K");
  const a = await yer(s, i0 - 40, 0.3), b = await yer(s, i0 - 30, 0.5);
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  await bekle();
  let l = await liste();
  t.esit([l.length, l[0].tur], [1, "kutu"], "kutu çizildi");
  const ilk = l[0].n;
  t.esit(await yigin(), [1, 0], "çizim bir geri alma adımı");

  // ─── Taşı, geri al, ileri al ───────────────────────────────────────────────
  const ox = Math.round((a.x + b.x) / 2), oy = Math.round((a.y + b.y) / 2);
  await s.surukle(ox, oy, ox, oy + 150);
  await bekle();
  const tasinmis = (await liste())[0].n;
  t.dogru(tasinmis[0].p !== ilk[0].p, "kutu taşındı");
  t.esit(await yigin(), [2, 0], "taşıma tek adım (sürükleme boyunca değil, bırakınca)");
  await ctrl("z");
  t.esit((await liste())[0].n, ilk, "Ctrl+Z: kutu eski yerinde");
  t.esit((await depoOku(s, DEPO.cizim)).BTCUSDT[0].n, ilk, "geri alınan hâl depoya yazıldı");
  t.esit(await yigin(), [1, 1], "bir adım ileri alma yığınında");
  await ctrl("y");
  t.esit((await liste())[0].n, tasinmis, "Ctrl+Y: taşınmış hâle döndü");
  await ctrl("z");
  await ctrl("z", true);
  t.esit((await liste())[0].n, tasinmis, "Ctrl+Shift+Z de ileri alır");

  // ─── Sil, geri al ──────────────────────────────────────────────────────────
  const id = (await liste())[0].id;
  await s.calistir((id) => { cizim.secili = id; }, id);
  await s.tus("Delete");
  await bekle();
  t.esit((await liste()).length, 0, "Delete ile silindi");
  await ctrl("z");
  l = await liste();
  t.esit([l.length, l[0].id, l[0].n], [1, id, tasinmis], "Ctrl+Z: silinen kutu geri geldi");

  // ─── Yeni değişiklik ileri almayı boşaltır ─────────────────────────────────
  await ctrl("z");
  t.esit((await yigin())[1] > 0, true, "geri alındı, ileri alma dolu");
  await s.tus("Escape");
  await s.tus("Y");
  const c = await yer(s, i0 - 10, 0.4);
  await s.tikla(c.x, c.y);
  await bekle();
  t.esit([(await liste()).map((x) => x.tur), (await yigin())[1]], [["kutu", "yatay"], 0], "yeni çizim ileri alma yığınını boşalttı");
  await ctrl("y");
  t.esit((await liste()).map((x) => x.tur), ["kutu", "yatay"], "boş ileri alma bir şey yapmaz");

  // ─── İşlem (Long/Short) etkilenmez ─────────────────────────────────────────
  // Depoya doğrudan bir işlem çizimi konur (geçmişe girmez); ardından yatay silinir ve geri alınır.
  const adim = (await yigin())[0];
  await s.calistir(() => {
    const k = cizimler().find((x) => x.tur === "yatay");
    cizimler().push({ id: "sahte-long", tur: "long", n: [{ t: k.n[0].t, p: k.n[0].p }, { t: k.n[0].t, p: k.n[0].p * 0.99 }, { t: k.n[0].t, p: k.n[0].p * 1.02 }] });
    cizimGecmisi.kontrol();
  });
  t.esit((await yigin())[0], adim, "yalnız işlem eklemek geçmişe adım yazmaz");
  await ctrl("z");
  t.esit((await liste()).map((x) => x.tur), ["kutu", "long"], "Ctrl+Z yatayı geri aldı, işlem yerinde kaldı");

  // ─── Yazı kutusundayken çalışmaz ───────────────────────────────────────────
  const once = await liste();
  await s.calistir(() => { const i = document.createElement("input"); i.id = "deneme-girdi"; document.body.append(i); i.focus(); });
  await ctrl("z");
  t.esit(await liste(), once, "yazı kutusundayken Ctrl+Z çizimlere dokunmaz");
  await s.calistir(() => document.querySelector("#deneme-girdi").remove());
};
