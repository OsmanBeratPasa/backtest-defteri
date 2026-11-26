"use strict";

// Oynatma (Tur 6): hız kademeleri (0,5× 1× 2× 4× 8×, 1× = 400 ms/mum), + / − tuşları, kare ile eşzamanlı döngü
// (sapma birikmez, bir karede en çok bir mum, sekme arkadayken bekler, dönünce birikmiş adımları art arda açmaz)
// ve bir mum geri (← ve geri()): grafik, göstergeler ve pencere ileri-geri sonra aynı; geleceği sızdırmıyor; açık
// işlem ya da bekleyen emir varken geri alınmıyor (bildirimle); oturum özetine dokunmuyor; en az geçmiş sınırı.
const { DEPO, replayKonumu, ac, depoOku, bildirimler, metin } = require("./_yardimci");

module.exports = async (t) => {
  const OTURUM = { islemler: [{ id: "x1", yon: "long", giris: 43800, stop: 43200, hedef: 45000, cikis: 45000 }] };
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.oturum]: OTURUM, [DEPO.ayar]: { gosterge: { vwap: true, rvwap: true } } });
  await s.tema(false);
  const g = await s.kutu("#grafik");
  const oynuyor = () => s.calistir(() => document.querySelector("#oynat").dataset.oynuyor);
  // Hız: alt şeritteki kaydırıcının kademesi (0–4) → kat ("0.5", "1", … "8").
  const hiz = () => s.calistir(() => String(HIZ_KADEMELERI[Number(document.querySelector("#hiz").value)]));
  const hizKoy = (kat) => s.calistir((k) => { const h = document.querySelector("#hiz"); h.value = String(HIZ_KADEMELERI.indexOf(Number(k))); h.dispatchEvent(new Event("input", { bubbles: true })); }, kat);
  const durdur = async () => { if ((await oynuyor()) === "1") await s.tus(" "); };

  // ─── Hız kaydırıcısı ve + / − ──────────────────────────────────────────────
  const yazilari = [];
  for (const k of ["0.5", "1", "2", "4", "8"]) { await hizKoy(k); yazilari.push([await hiz(), await s.calistir(() => document.querySelector("#hiz-yazi").textContent)]); }
  t.esit([await s.calistir(() => [document.querySelector("#hiz").min, document.querySelector("#hiz").max]), yazilari],
    [["0", "4"], [["0.5", "0,5×"], ["1", "1×"], ["2", "2×"], ["4", "4×"], ["8", "8×"]]], "hız kademeleri 0,5× 1× 2× 4× 8× (kaydırıcı ve yazısı)");
  await hizKoy("1");
  t.esit(await hiz(), "1", "varsayılan 1×");
  t.esit(await s.calistir(() => hizAraligi()), 400, "1× = 400 ms/mum");
  await s.tus("+");
  t.esit(await hiz(), "2", "+ bir kademe hızlandırır");
  for (let k = 0; k < 5; k++) await s.tus("+");
  t.esit(await hiz(), "8", "+ en hızlıda kalır");
  t.esit(await s.calistir(() => hizAraligi()), 50, "8× = 50 ms/mum");
  for (let k = 0; k < 6; k++) await s.tus("-");
  t.esit(await hiz(), "0.5", "− en yavaşta kalır");
  t.esit(await s.calistir(() => hizAraligi()), 800, "0,5× = 800 ms/mum");
  await s.tus("+", { ctrl: true });
  t.esit(await hiz(), "0.5", "Ctrl + + hızı değiştirmez (tarayıcının yakınlaştırması)");
  await s.calistir(() => { const el = document.querySelector("#baslangic"); el.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true })); });
  t.esit(await hiz(), "0.5", "yazı kutusundayken + hızı değiştirmez");
  await s.tus("+");
  t.esit(await hiz(), "1", "− / + ile 1×'e dönüldü");

  // ─── Döngü: kare ile eşzamanlı ─────────────────────────────────────────────
  // Her "mum" olayının anı ve her karenin durum.i'si kaydedilir.
  await s.calistir(() => {
    window.__oy = { mum: [], kare: [] };
    olay.dinle("mum", () => window.__oy.mum.push(performance.now()), "test");
    const d = () => { window.__oy.kare.push(durum.i); requestAnimationFrame(d); };
    requestAnimationFrame(d);
  });
  const olc = async (deger, ms) => {
    await hizKoy(deger);
    await s.calistir(() => { window.__oy.mum = []; window.__oy.kare = []; });
    if ((await oynuyor()) !== "1") await s.tus(" ");
    await s.bekle(ms);
    await durdur();
    return s.calistir(() => {
      const m = window.__oy.mum, k = window.__oy.kare;
      let enCok = 0;
      for (let j = 1; j < k.length; j++) enCok = Math.max(enCok, k[j] - k[j - 1]);
      return { adet: m.length, ort: m.length > 1 ? (m.at(-1) - m[0]) / (m.length - 1) : null, enCok };
    });
  };
  const sekiz = await olc("8", 1500);
  t.dogru(sekiz.adet >= 22 && sekiz.adet <= 31, `8×: 1,5 sn'de ~30 mum (${sekiz.adet})`);
  t.yakin(sekiz.ort, 50, 4, "8×: mumlar arası ortalama 50 ms (sapma birikmiyor)");
  t.esit(sekiz.enCok, 1, "8×: bir karede en çok bir mum (her mum çizilir)");
  const iki = await olc("2", 1300);
  t.yakin(iki.ort, 200, 12, `2×: mumlar arası ortalama 200 ms (${iki.adet} mum)`);
  t.esit(await s.calistir(() => durum.zamanlayici), null, "durunca döngü kalmıyor");
  const durunca = await s.calistir(() => durum.i);
  await s.bekle(300);
  t.esit(await s.calistir(() => durum.i), durunca, "durdurulunca mum açılmıyor");
  // Oynarken hız değişince yeni hızla sürer.
  await hizKoy("0.5");
  await s.tus(" ");
  await s.bekle(500);
  const yavas = await s.calistir(() => durum.i);
  await s.tus("+"); await s.tus("+"); await s.tus("+"); await s.tus("+"); // 8×
  await s.bekle(700);
  const hizli = await s.calistir(() => durum.i);
  await durdur();
  t.dogru(hizli - yavas >= 8, `oynarken + ile hızlanır (0,7 sn'de ${hizli - yavas} mum)`);

  // ─── Sekme arkadayken ──────────────────────────────────────────────────────
  await hizKoy("1");
  await s.tus(" ");
  await s.bekle(500);
  const once = await s.calistir(() => durum.i);
  const diger = await t.sayfa("about:blank");
  await s.bekle(2500);
  const arka = await s.calistir(() => ({ i: durum.i, g: document.visibilityState }));
  t.esit(arka.g, "hidden", "öbür sekme önde: replay sekmesi gizli");
  t.dogru(arka.i - once <= 1, `arkadayken oynatma bekler (${arka.i - once} mum)`);
  await s.cdp("Page.bringToFront");
  const donus = await s.calistir(async () => { const i0 = durum.i; await new Promise((r) => setTimeout(r, 150)); const i1 = durum.i; await new Promise((r) => setTimeout(r, 900)); return [i0, i1, durum.i]; });
  t.dogru(donus[1] - donus[0] <= 1, `öne dönünce birikmiş adımlar art arda açılmaz (ilk 150 ms'de ${donus[1] - donus[0]} mum)`);
  t.dogru(donus[2] - donus[0] >= 2, `öne dönünce oynatma sürer (1 sn'de ${donus[2] - donus[0]} mum)`);
  t.esit(await oynuyor(), "1", "oynatma düğmesi arkadayken de oynuyor gösterdi");
  await durdur();
  await diger.kapat();
  await s.kare(2);

  // ─── Bir mum geri ──────────────────────────────────────────────────────────
  // Grafikteki bütün seriler (mum, hacim, VWAP, RVWAP) ve pencere, üç mum ileri üç mum geri sonra aynı olmalı.
  const resim = () => s.calistir(() => ({
    i: durum.i, ofset: durum.ofset, bitis: durum.bitis,
    seriler: grafik.panes().flatMap((p) => p.getSeries()).map((sr) => JSON.stringify(sr.data())),
  }));
  const pencereTutarli = () => s.calistir(() => {
    const d = mumSerisi.data();
    return d.length === durum.bitis - durum.ofset + 1 && d[0].time === durum.mumlar[durum.ofset][0] && d.at(-1).time === durum.mumlar[durum.bitis][0] && durum.bitis <= durum.i;
  });
  const sizinti = () => s.calistir(() => {
    const saat = replaySaati(), sure = ZD[durum.zd];
    return grafik.panes().flatMap((p) => p.getSeries()).every((sr) => { const z = sr.data().at(-1)?.time; return z == null || z + sure <= saat; });
  });
  const r0 = await resim();
  t.dogru(r0.seriler.length >= 4, `en az dört seri (mum, hacim, VWAP, RVWAP): ${r0.seriler.length}`);
  for (let k = 0; k < 3; k++) await s.tus("ArrowRight");
  t.esit((await resim()).i, r0.i + 3, "üç mum ileri");
  await s.tus("ArrowLeft");
  t.esit(await s.calistir(() => [durum.i, durum.bitis, mumSerisi.data().at(-1).time === durum.mumlar[durum.i][0]]), [r0.i + 2, r0.i + 2, true],
    "← son açılan mumu geri alır, grafikten çıkarır");
  t.dogru(await pencereTutarli(), "geri sonra grafikteki mumlar = pencere");
  t.dogru(await sizinti(), "geri sonra hiçbir seri replay saatini geçmiyor");
  await s.calistir(() => geri());
  await s.calistir(() => geri());
  const r1 = await resim();
  t.esit([r1.i, r1.ofset, r1.bitis], [r0.i, r0.ofset, r0.bitis], "geri() iki kez daha: ilk konum ve pencere");
  t.dogru(r1.seriler.every((d, k) => d === r0.seriler[k]), "üç ileri üç geri: bütün serilerin verisi (göstergeler dahil) aynı");
  t.esit((await depoOku(s, DEPO.konum)).saat, await s.calistir(() => replaySaati()), "konum kaydı geri alınan saate göre");
  t.esit(await depoOku(s, DEPO.oturum), OTURUM, "oturum özeti deposuna dokunulmadı");
  t.esit(await metin(s, '[data-oturum="sayi"]'), "1", "oturum özeti aynı");
  // Oynarken ← oynatmayı durdurur.
  await s.tus(" ");
  await s.bekle(500);
  await s.tus("ArrowLeft");
  t.esit(await oynuyor(), "0", "← oynatmayı durdurur");
  const sonra = await s.calistir(() => durum.i);
  await s.bekle(500);
  t.esit(await s.calistir(() => durum.i), sonra, "← sonra oynatma sürmüyor");
  // Yazı kutusunda ← çalışmaz.
  await s.calistir(() => document.querySelector("#baslangic").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })));
  t.esit(await s.calistir(() => durum.i), sonra, "yazı kutusundayken ← çalışmaz");
  // Pencere geride (grafik çok geriye kaydırılmış): grafiğe dokunulmaz, pencere tutarlı kalır.
  await s.calistir(() => gorunumuKur(durum.i - 6000, durum.i - 5850));
  await s.kare(3);
  const geride = await s.calistir(() => [durum.i, durum.bitis]);
  t.dogru(geride[1] < geride[0], "pencere son mumdan geride");
  await s.tus("ArrowLeft");
  t.esit(await s.calistir(() => [durum.i, durum.bitis]), [geride[0] - 1, geride[1]], "pencere geridayken ←: i azalır, grafik aynı");
  t.dogru(await pencereTutarli(), "pencere geridayken ← sonra grafikteki mumlar = pencere");
  await s.calistir(() => sagaYasla());
  await s.kare(3);

  // Açık işlem ve bekleyen emir varken geri alınmaz.
  const geriEngelli = async (ad) => {
    const i = await s.calistir(() => durum.i);
    await s.calistir(() => { olaylar.liste.length = 0; olayListesiYaz(); seritMesajiKaldir(); });
    await s.tus("ArrowLeft");
    t.esit(await s.calistir(() => durum.i), i, `${ad}: ← mum geri almaz`);
    t.dogru((await bildirimler(s)).some((b) => /geri alınamaz/.test(b)), `${ad}: bildirim söyler`);
  };
  await s.tus("l");
  await s.tikla(g.x + g.w * 0.55, g.y + g.h * 0.62);
  await s.fare("mouseMoved", 5, 5);
  t.dogru(await s.calistir(() => cizimler().some((c) => c.tur === "long" && c.durum === "acik")), "Long hazır");
  await geriEngelli("hazır piyasa emri");
  const giris = await s.calistir(() => { const c = cizimler().find((x) => x.tur === "long" && x.durum === "acik"), r = document.querySelector("#grafik").getBoundingClientRect();
    return { x: r.left + (xHesapla(c.n[0].t) + xHesapla(c.n[1].t)) / 2, y: r.top + yHesapla(c.n[0].p) }; });
  await s.surukle(giris.x, giris.y, giris.x, giris.y + 45);
  await s.fare("mouseMoved", 5, 5);
  t.dogru(await s.calistir(() => cizimler().find((x) => x.tur === "long" && x.durum === "acik")?.bekliyor === true), "emir bekliyor");
  await geriEngelli("bekleyen emir");
  await s.calistir(() => { const c = cizimler().find((x) => x.tur === "long" && x.durum === "acik"); cizimSil(c); });
  await s.kare(2);
  await s.tus("l");
  await s.tikla(g.x + g.w * 0.55, g.y + g.h * 0.62);
  await s.bekleKosul(() => cizimler().some((c) => c.tur === "long" && c.durum === "acik"), { ad: "Long kondu" });
  await s.fare("mouseMoved", 5, 5);
  // Stop tıklanan yerin fiyatından gelir ve o, fiyat ekseninin o anki ölçeğine bağlıdır: bazen sonraki mumun dibinin üstüne
  // düşüyor, işlem dolduğu mumda stopla kapanıyordu (aralıklı kırık). Burada açık kalan bir işlem gerekiyor: stop ve hedef
  // sonraki mumun erişemeyeceği yere (girişin %50 altı / üstü) konur.
  await s.calistir(() => {
    const c = cizimler().find((x) => x.tur === "long" && x.durum === "acik"), g = c.n[0].p;
    pozEmirYaz(c, emirOlustur("long", g, g * 0.5, g * 1.5, g));
    cizimKaydet();
  });
  await s.tus("ArrowRight");
  t.dogru(await s.calistir(() => cizimler().some((c) => c.tur === "long" && c.durum === "acik" && c.kilit)), "işlem açıldı");
  await geriEngelli("açık işlem");
  s.diyalogCevabi(true);
  await s.calistir(() => { const c = cizimler().find((x) => x.tur === "long" && x.durum === "acik"); cizimSil(c); });
  t.esit(await s.calistir(() => cizimler().filter((c) => c.durum === "acik").length), 0, "işlem iptal edildi");
  const i2 = await s.calistir(() => durum.i);
  await s.tus("ArrowLeft");
  t.esit(await s.calistir(() => durum.i), i2 - 1, "işlem kalmayınca ← yine çalışır");

  // En az geçmiş sınırı.
  await s.calistir(() => replayBaslat(0));
  t.esit(await s.calistir(() => durum.i), 20, "en erken başlangıç: 20. mum");
  await s.calistir(() => { olaylar.liste.length = 0; olayListesiYaz(); seritMesajiKaldir(); });
  await s.tus("ArrowLeft");
  t.esit(await s.calistir(() => durum.i), 20, "20 mumluk geçmişin altına inilmez");
  t.dogru((await bildirimler(s)).some((b) => /Daha geriye gidilemez/.test(b)), "sınırda bildirim");
  // Replay kapalıyken.
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay, { ad: "bitir" });
  const kapali = await s.calistir(() => durum.i);
  await s.tus("ArrowLeft");
  t.esit(await s.calistir(() => durum.i), kapali, "replay kapalıyken ← bir şey yapmaz");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 180000;
