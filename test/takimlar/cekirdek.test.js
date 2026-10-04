"use strict";

// js/cekirdek.js: hata yalıtımı, olay yolu, tarayıcı deposu. Tarayıcısız çalışır.
module.exports = async (t) => {
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js");
  // Bildirimleri ve konsolu say; gerçek bildirim kutusu burada yok.
  b.calistir(() => {
    globalThis.bildirimler = [];
    bildir = (mesaj) => { bildirimler.push(mesaj); };
    console = { error() {}, log() {}, warn() {} };
  });

  // guvenli: hata dışarı sızmaz, yedek döner, hata listeye girer.
  t.esit(b.calistir(() => guvenli("deneme", () => { throw new Error("patladı"); }, 42)()), 42, "guvenli hata verince yedeği döndürür");
  t.esit(b.calistir(() => guvenli("deneme", (a, c) => a + c)(2, 3)), 5, "guvenli hata yokken sonucu döndürür");
  t.esit(b.calistir(() => hatalar.map((h) => [h.modul, h.mesaj])), [["deneme", "patladı"]], "hata listeye yazılır");

  // Aynı modül art arda hata verince tek bildirim; başka modül ayrı bildirim.
  b.calistir(() => { for (let k = 0; k < 5; k++) guvenli("deneme", () => { throw new Error("yine"); })(); });
  t.esit(b.calistir(() => bildirimler.length), 1, "aynı modülün yinelenen hatası tek bildirim çıkarır");
  b.calistir(() => guvenli("baska", () => { throw new Error("x"); })());
  t.esit(b.calistir(() => bildirimler.length), 2, "başka modülün hatası ayrıca bildirilir");
  t.esit(b.calistir(() => hatalar.length), 7, "her hata listede");

  // Hata listesi sınırsız büyümez.
  b.calistir(() => { for (let k = 0; k < 100; k++) hataBildir("cok", new Error(String(k))); });
  t.esit(b.calistir(() => [hatalar.length, hatalar.at(-1).mesaj]), [50, "99"], "hata listesi son 50 hatayı tutar");

  // olay.yay: patlayan dinleyici sıradakileri durdurmaz.
  t.esit(b.calistir(() => {
    const sira = [];
    olay.dinle("mum", () => sira.push("a"), "a");
    olay.dinle("mum", () => { throw new Error("gösterge patladı"); }, "b");
    olay.dinle("mum", (x) => sira.push("c" + x), "c");
    olay.yay("mum", 7);
    return [sira, hatalar.at(-1).modul];
  }), [["a", "c7"], "b"], "patlayan dinleyiciden sonrakiler de çalışır, hata doğru modüle yazılır");

  // Dinlemeyi bırakma.
  t.esit(b.calistir(() => {
    let n = 0;
    const birak = olay.dinle("x", () => n++, "m");
    olay.yay("x"); birak(); olay.yay("x");
    return n;
  }), 1, "bırakılan dinleyici çağrılmaz");

  // "hata" olayı: etkileşim parçaları kendini toparlayabilsin diye her hatada yayılır.
  t.esit(b.calistir(() => {
    const gelen = [];
    olay.dinle("hata", (modul) => gelen.push(modul), "toparla");
    guvenli("fare", () => { throw new Error("sürükleme"); })();
    return gelen;
  }), ["fare"], "her hatada 'hata' olayı yayılır");

  // Söz dönen işlevde ret de yakalanır.
  t.esit(await b.calistir(() => guvenli("soz", async () => { throw new Error("ret"); }, "yedek")()), "yedek", "guvenli söz reddini de yakalar");

  // kareBirlestir: aynı karede çok istek, tek çalışma.
  t.esit(b.calistir(() => {
    let n = 0, bekleyen = null;
    requestAnimationFrame = (f) => { bekleyen = f; };
    const ciz = kareBirlestir("ciz", () => n++);
    ciz(); ciz(); ciz();
    bekleyen();
    ciz();
    bekleyen();
    return n;
  }), 2, "kareBirlestir kare başına bir kez çalıştırır");

  // Depo: bozuk kayıt, dolu depo.
  t.esit(b.calistir(() => {
    localStorage.setItem("bozuk", "{yarım");
    return [kayit.oku("bozuk", "v"), kayit.oku("yok", 3), kayit.yaz("a", { x: 1 }), kayit.oku("a")];
  }), ["v", 3, true, { x: 1 }], "kayit bozuk ya da olmayan kayıtta varsayılanı döndürür");
  t.esit(b.calistir(() => {
    localStorage.setItem = () => { throw new Error("dolu"); };
    return kayit.yaz("a", 1);
  }), false, "depo doluyken kayit.yaz hata vermez, false döner");

  t.esit(b.calistir(() => [moduller.has("cekirdek"), dosyadanModul("file:///C:/x/js/cizim/araclar/fib.js")]), [true, "fib"], "modül kaydı ve dosyadan modül adı");
};
