"use strict";

// Tur 51: sağ tık menüsü (js/sag-menu.js) ve mıknatıs (kapalı / zayıf / güçlü, Ctrl tersi, gelecek sızdırmama).
const fs = require("node:fs");
const path = require("node:path");
const { DEPO, replayKonumu, ac, yenile, yer, nokta, cizimListesi, depoOku, hazirBekle, bildirimler } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);
  const g = await s.kutu("#grafik");
  const liste = () => cizimListesi(s);
  const menuVar = () => s.calistir(() => !!document.querySelector(".sag-menu-kutu"));
  const menuTik = async (id) => {
    const sel = `[data-sag-menu="${id}"]`;
    await s.calistir((q) => document.querySelector(q)?.scrollIntoView({ block: "nearest" }), sel);
    await s.kare(1);
    await s.ogeyeTikla(sel);
    await s.kare(2);
  };
  const bosNoktaBul = () => s.calistir(() => {
    const r = document.querySelector("#grafik").getBoundingClientRect();
    const x = Math.round(r.width * 0.4);
    for (const oran of [0.72, 0.25, 0.82, 0.15]) {
      const y = Math.round(r.height * oran);
      if (!isabetBul(x, y)) return { x: Math.round(r.left + x), y: Math.round(r.top + y) };
    }
    return { x: Math.round(r.left + x), y: Math.round(r.top + r.height * 0.72) };
  });

  // ─── Boş yerde sağ tık: bosSagTik yayılmaz, menü satırları çalışır ─────────
  await s.calistir(() => { window.__bosSagTikSayisi = 0; olay.dinle("bosSagTik", () => { window.__bosSagTikSayisi++; }, "test"); });
  const bosNokta = await bosNoktaBul();
  await s.sagTikla(bosNokta.x, bosNokta.y);
  await s.kare(2);
  t.esit([await menuVar(), await s.calistir(() => window.__bosSagTikSayisi)], [true, 0], "boş sağ tık menü açar, bosSagTik olayı yayılmaz");
  t.esit(await s.calistir(() => [...document.querySelectorAll(".sag-menu-satir")].map((b) => b.dataset.sagMenu)),
    ["gorunum", "kopyala", "yatay", "alarm", "imlec", "sigdir", "gizle", "sil", "sag-tik-tercihi", "miknatis"],
    "boş sağ tık menüsü bütün beklenen satırları içerir");

  // Görünüm ayarları
  await menuTik("gorunum");
  t.esit(await s.calistir(() => document.querySelector(".ga-pencere #ga-baslik")?.textContent), "Görünüm ayarları",
    "Görünüm ayarları satırı grafikAyarAc()'ı açar");
  await s.tus("Escape");
  await s.kare(2);

  // Fiyatı kopyala (clipboard stub ile)
  await s.calistir(() => {
    window.__pano = null;
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (v) => { window.__pano = v; } } });
  });
  await s.sagTikla(bosNokta.x, bosNokta.y);
  await s.kare(2);
  await menuTik("kopyala");
  t.dogru(await s.calistir(() => typeof window.__pano === "string" && window.__pano.includes(",")), "Fiyatı kopyala Türkçe biçimde panoya yazar");

  // Bu fiyata yatay çizgi (boş sağ tık noktasından ayrı bir yerde)
  const yatayNokta = { x: Math.round(g.x + g.w * 0.4), y: Math.round(g.y + g.h * 0.15) };
  await s.sagTikla(yatayNokta.x, yatayNokta.y);
  await s.kare(2);
  await menuTik("yatay");
  t.esit((await liste()).map((c) => c.tur), ["yatay"], "Bu fiyata yatay çizgi ekler");

  // Bu fiyata alarm: sonraki mumun fiyatına koyup ilerletince alarm çalar ve durur
  const sonraki = await s.calistir(() => {
    const m = durum.mumlar[durum.i + 1], r = document.querySelector("#grafik").getBoundingClientRect();
    const p = (m[2] + m[3]) / 2;
    return { x: Math.round(r.left + r.width * 0.45), y: Math.round(r.top + yHesapla(p)) };
  });
  await s.sagTikla(sonraki.x, sonraki.y);
  await s.kare(2);
  await menuTik("alarm");
  t.esit((await liste()).at(-1)?.stil?.alarm, true, "Bu fiyata alarm yatay çizgiyi alarmlı ekler");
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit((await liste()).at(-1)?.stil?.alarm, false, "fiyat seviyeye değince alarm bir kez çalar ve kapanır");
  t.dogru((await bildirimler(s)).some((m) => m.includes("Alarm")), "alarm Olaylar/şerit bildirimini verir");

  // Dikey imleci bu zamana kilitle / çöz
  const mumYer = await yer(s, i0 - 20, 0.35);
  await s.sagTikla(mumYer.x, mumYer.y);
  await s.kare(2);
  await menuTik("imlec");
  t.esit(await s.calistir(() => [document.querySelector("#grafik").classList.contains("sag-menu-kilitli-imlec"), sagMenuKilitliZaman === durum.mumlar[durum.i - 21][0]]),
    [true, true], "dikey imleç tıklanan mumun zamanına kilitlenir");
  let bos = await bosNoktaBul();
  await s.sagTikla(bos.x, bos.y);
  await s.kare(2);
  await menuTik("imlec");
  t.esit(await s.calistir(() => [document.querySelector("#grafik").classList.contains("sag-menu-kilitli-imlec"), sagMenuKilitliZaman]),
    [false, null], "dikey imleç kilidi çözülür");

  // Gelecek muma dikey imleç kilitlenmez
  await s.calistir(() => diziyiGoster(durum.i - 60, durum.i + 40));
  await s.kare(2);
  const gelecekX = await s.calistir(() => {
    const r = document.querySelector("#grafik").getBoundingClientRect();
    return Math.round(r.left + diziX(durum.i + 10));
  });
  bos = await bosNoktaBul();
  await s.sagTikla(gelecekX, bos.y);
  await s.kare(2);
  t.esit(await s.calistir(() => document.querySelector('[data-sag-menu="imlec"]').disabled), true, "açılmamış muma dikey imleç kilitlenemez");
  await s.tus("Escape");

  // Görünümü sığdır
  await s.calistir(() => grafik.priceScale("right").applyOptions({ autoScale: false }));
  bos = await bosNoktaBul();
  await s.sagTikla(bos.x, bos.y);
  await s.kare(2);
  const sigdirOnce = await s.calistir(() => {
    const r = gorunenDizi();
    grafik.priceScale("right").applyOptions({ autoScale: false });
    return { genis: r.to - r.from, bitis: durum.bitis, ofset: durum.ofset };
  });
  await menuTik("sigdir");
  t.esit(await s.calistir(() => grafik.priceScale("right").options().autoScale), true, "Görünümü sığdır otomatik ölçeği açar");
  const sigdirSonra = await s.calistir(() => {
    const r = gorunenDizi();
    return { genis: r.to - r.from, to: r.to, i: durum.i, pencere: durum.bitis - durum.ofset };
  });
  t.dogru(Math.abs(sigdirSonra.genis - sigdirOnce.genis) < 2 && sigdirSonra.to >= sigdirSonra.i && sigdirSonra.to < sigdirSonra.i + 200,
    "Görünümü sığdır açılmış son mumlara döner, yakınlığı korur (bütün veriyi göstermez)");
  t.dogru(sigdirSonra.pencere <= sigdirOnce.bitis - sigdirOnce.ofset + 200 || sigdirSonra.pencere < 30000,
    "Görünümü sığdır pencereyi bütün veriye genişletmez");
  await s.calistir(() => sagaYasla());
  await s.kare(2);

  // Çizimleri gizle / göster
  bos = await bosNoktaBul();
  await s.sagTikla(bos.x, bos.y);
  await s.kare(2);
  await menuTik("gizle");
  t.esit(await s.calistir(() => cizimlerGizli()), true, "menüden çizimler gizlenir");
  bos = await bosNoktaBul();
  await s.sagTikla(bos.x, bos.y);
  await s.kare(2);
  await menuTik("gizle");
  t.esit(await s.calistir(() => cizimlerGizli()), false, "menüden çizimler yeniden gösterilir");

  // Bütün çizimleri sil (onaylı)
  s.diyalogCevabi(false);
  bos = await bosNoktaBul();
  await s.sagTikla(bos.x, bos.y);
  await s.kare(2);
  await menuTik("sil");
  t.esit((await liste()).length, 2, "onay reddedilirse çizimler silinmez");
  s.diyalogCevabi(true);
  bos = await bosNoktaBul();
  await s.sagTikla(bos.x, bos.y);
  await s.kare(2);
  await menuTik("sil");
  t.esit((await liste()).length, 0, "onay verilirse bütün çizimler silinir");

  // ─── Çizim üstünde sağ tık: varsayılan siler, tercihle menü açar ───────────
  const y1 = await yer(s, i0 - 40, 0.35), y2 = await yer(s, i0 - 40, 0.55);
  await s.tus("y"); await s.tikla(y1.x, y1.y);
  await s.tus("y"); await s.tikla(y2.x, y2.y);
  await s.kare(2);
  await s.sagTikla(y1.x + 80, y1.y);
  await s.kare(2);
  t.esit([(await liste()).length, await menuVar()], [1, false], "varsayılan davranışta çizime sağ tık doğrudan siler");

  // Tercihi menü aç yap
  bos = await bosNoktaBul();
  await s.sagTikla(bos.x, bos.y);
  await s.kare(2);
  await menuTik("sag-tik-tercihi");
  t.esit((await depoOku(s, DEPO.ayar))?.cizimSagTik, "menu", "çizime sağ tık tercihi depoya yazılır");
  await s.tus("Escape");
  await yenile(s);

  // Eski çizgi uzaklaştırılmış görünümde kondu; yenilemeden sonra ölçek mumlara oturur ve ekranın dışında kalır.
  // Menü görünen yerdeki yeni bir çizgide sınanır.
  await s.calistir(() => { cizimListesiYaz([]); cizim.secili = null; cizimKaydet(); yenidenCiz(); });
  const y3 = await yer(s, i0 - 40, 0.45);
  await s.tus("y"); await s.tikla(y3.x, y3.y);
  await s.kare(2);
  t.esit((await liste()).length, 1, "yenilemeden sonra görünen yere çizgi kondu");
  const y2Yer = { x: y3.x + 80, y: y3.y };
  await s.sagTikla(y2Yer.x, y2Yer.y);
  await s.kare(2);
  t.esit(await s.calistir(() => [...document.querySelectorAll(".sag-menu-satir")].map((b) => b.dataset.sagMenu)),
    ["ayar", "cogalt", "kilit", "one", "arkaya", "gizle", "sablon", "sil"],
    "çizim sağ tık menüsü beklenen işlemleri içerir");
  await menuTik("cogalt");
  t.esit((await liste()).length, 2, "menüden Çoğalt yeni çizim oluşturur");

  // Polyline çizerken sağ tık bitirmeye devam eder
  await s.tus("p");
  const k1 = await yer(s, i0 - 50, 0.4), k2 = await yer(s, i0 - 40, 0.5);
  await s.tikla(k1.x, k1.y);
  await s.tikla(k2.x, k2.y);
  await s.sagTikla(k2.x + 20, k2.y + 20);
  await s.kare(2);
  t.esit([(await liste()).at(-1)?.tur, await menuVar()], ["polyline", false], "çizim yaparken sağ tık menü açmaz, çizimi bitirir");

  // ─── Mıknatıs: kapalı / zayıf / güçlü, Ctrl tersi, geleceği sızdırmama ─────
  await s.calistir(() => diziyiGoster(durum.i - 60, durum.i + 30));
  await s.kare(2);
  const miknatis = await s.calistir(() => {
    const j = durum.i - 10, m = durum.mumlar[j], x = diziX(j);
    const yHigh = yHesapla(m[2]), yUzak = Math.max(4, yHigh - 40);
    const uzakN = noktaBul(x, yUzak);
    const sonuclar = {};
    delete ayar.miknatis;
    sonuclar.kapali = cizimMiknatisNoktasi(x, yHigh - 4, uzakN, false).p === uzakN.p;
    sonuclar.kapaliCtrl = cizimMiknatisNoktasi(x, yHigh - 4, uzakN, true).p === m[2];
    ayar.miknatis = "zayif";
    sonuclar.zayifYakin = cizimMiknatisNoktasi(x, yHigh - 4, uzakN, false).p === m[2];
    sonuclar.zayifUzak = cizimMiknatisNoktasi(x, yUzak, uzakN, false).p === uzakN.p;
    sonuclar.zayifCtrl = cizimMiknatisNoktasi(x, yHigh - 4, uzakN, true).p === uzakN.p;
    ayar.miknatis = "guclu";
    sonuclar.gucluUzak = cizimMiknatisNoktasi(x, yUzak, uzakN, false).p === m[2];
    sonuclar.gucluCtrl = cizimMiknatisNoktasi(x, yUzak, uzakN, true).p === uzakN.p;
    // Gelecekteki mum (j > durum.i) asla yapışmaz
    const gx = diziX(durum.i + 5), gm = durum.mumlar[durum.i + 5], gn = { t: gm[0], p: gm[2] + 10 };
    sonuclar.gelecek = cizimMiknatisNoktasi(gx, yHesapla(gm[2]), gn, false).p === gn.p;
    delete ayar.miknatis;
    return sonuclar;
  });
  t.esit(miknatis, {
    kapali: true, kapaliCtrl: true, zayifYakin: true, zayifUzak: true,
    zayifCtrl: true, gucluUzak: true, gucluCtrl: true, gelecek: true,
  }, "mıknatıs kapalı/zayıf/güçlü, Ctrl tersi ve gelecek gizleme doğru");
  t.esit(s.hatalar, [], "sayfada hata yok");
  await s.calistir((k) => localStorage.removeItem(k), DEPO.cizim);
  await s.kapat();

  // ─── Dayanıklılık: sag-menu.js yokken bosSagTik çalışır ────────────────────
  const html = fs.readFileSync(path.join(t.kok, "replay.html"), "utf8")
    .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="../../">')
    .replace('<script src="js/sag-menu.js" data-modul="sag-menu"></script>', "");
  fs.writeFileSync(t.cikti("replay-sag-menusuz.html"), html);
  const s2 = await t.sayfa("test/cikti/replay-sag-menusuz.html");
  await s2.cdp("Page.bringToFront");
  await hazirBekle(s2);
  const g2 = await s2.kutu("#grafik");
  await s2.sagTikla(Math.round(g2.x + g2.w * 0.5), Math.round(g2.y + g2.h * 0.5));
  await s2.kare(2);
  t.esit(await s2.calistir(() => !!document.querySelector(".ga-pencere")), true, "sag-menu.js yokken boş sağ tık doğrudan Görünüm ayarlarını açar");
  t.esit(s2.hatalar, [], "sag-menu.js olmadan sayfada hata yok");
  await s2.kapat();
};
