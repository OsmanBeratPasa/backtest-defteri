"use strict";

// Hazır Tailwind stili (css/tw-replay.css). replay.html artık Tailwind'in tarayıcı derleyicisini (vendor/tailwind.js)
// yüklemiyor; derleyicinin üreteceği stil hazır dosyada. Bu takım üç şeyi sınar (kodda 1, 3, 2 sırasıyla):
//   1. Sayfa derleyiciyi yüklemiyor, hazır dosya derleyicinin kendi <style>'ını koyduğu yerde (daisyui.css'in hemen
//      arkasında): katman ve kural sırası aynı.
//   2. Dosya güncel: replay.html'in ve yüklediği betiklerin bugünkü sözcükleriyle yeniden üretilse aynı çıkar.
//      (Düşerse: node test/kos.js test/araclar/tw-uret.js)
//   3. Canlı DOM kapsanıyor: sayfa birçok sahnede (menüler, seçili çizimler, renk seçici, şablon menüsü, Fibonacci ve
//      hacim profili pencereleri, işlem kartı, bildirimler, başlangıç seçimi, replay kapalı, dar ekran) gezdirilir,
//      ekranda görünen bütün sınıflar toplanır; derleyici bu sınıflardan ne üretirse hazır dosyada aynen vardır.
//      JS'te dizgi birleştirerek üretilen bir sınıfı taramanın kaçırdığı durum burada yakalanır.
const fs = require("node:fs");
const path = require("node:path");
const { DEPO, SAAT, replayKonumu, ac, nokta, yenile, depoYaz } = require("./_yardimci");
const { uret, DOSYA } = require("../araclar/tw-uret");

module.exports = async (t) => {
  // 1. Yerleşim
  const s = await ac(t);
  const bas = await s.calistir(() => [...document.head.children].map((e) => e.getAttribute("href") || e.getAttribute("src") || e.tagName));
  t.dogru(!bas.includes("vendor/tailwind.js"), "replay.html Tailwind derleyicisini yüklemiyor");
  t.esit(bas.indexOf("css/tw-replay.css"), bas.indexOf("vendor/daisyui.css") + 1, "hazır stil daisyui.css'in hemen arkasında");
  t.dogru(bas.indexOf("css/tw-replay.css") < bas.indexOf("css/replay.css"), "hazır stil sayfanın kendi stillerinden önce");
  t.esit(await s.calistir(() => typeof tailwind === "undefined" && ![...document.querySelectorAll("style")].some((e) => /tailwindcss v4/.test(e.textContent))),
    true, "sayfada çalışan Tailwind derleyicisi yok");
  t.esit(await s.calistir(() => [getComputedStyle(document.querySelector("header")).display, getComputedStyle(document.querySelector("#araclar")).width]),
    ["flex", "48px"], "hazır stil uygulanıyor (üst çubuk flex, araç çubuğu w-12)");

  // 3. Canlı DOM. Sahnelerin sınıfları toplanır. (Derleyici sayfası sahnelerden SONRA açılır: yeni sekme öne geçer,
  // arkada kalan sekmede requestAnimationFrame çalışmaz.)
  const S = 14400, T = (k) => SAAT - k * S;
  const CIZIMLER = { BTCUSDT: [
    { id: "k1", tur: "kutu", n: [{ t: T(100), p: 44500 }, { t: T(85), p: 43500 }], stil: { metin: "Talep" } },
    { id: "f1", tur: "fib", n: [{ t: T(62), p: 42000 }, { t: T(47), p: 44800 }] },
    { id: "p1", tur: "polyline", n: [{ t: T(140), p: 43000 }, { t: T(130), p: 42000 }, { t: T(120), p: 43000 }], kapali: true },
    { id: "y1", tur: "yatay", n: [{ t: T(70), p: 45250.5 }] },
    { id: "h1", tur: "hacim-araligi", sure: S, n: [{ t: T(40), p: 44000 }, { t: T(22), p: 43000 }] },
  ] };
  const DEFTER = { stratejiler: [{ id: "s1", ad: "Kırılım", kart: "H3" }], islemler: [] };
  await depoYaz(s, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: CIZIMLER, [DEPO.defter]: DEFTER,
    [DEPO.oturum]: { islemler: [{ id: "x", yon: "long", giris: 43800, stop: 43200, hedef: 45000, cikis: 45000 }] } });
  await yenile(s);
  const g = await s.kutu("#grafik");
  const i0 = await s.calistir(() => durum.i);
  const siniflar = new Set();
  const topla = async () => {
    await s.kare(2);
    for (const c of await s.calistir(() => [...new Set([...document.querySelectorAll("*")].flatMap((e) => [...e.classList]))])) siniflar.add(c);
  };
  const bos = () => s.fare("mouseMoved", 5, 5);
  const cizimeTikla = async (geri, p, cift = false) => {
    const n = await nokta(s, i0 - geri, p);
    await (cift ? s.ciftTikla(n.x, n.y) : s.tikla(n.x, n.y));
    await bos();
  };
  const K = (alan) => `#cizim-cubugu [data-stil-alan="${alan}"]`;

  await topla();
  for (const m of ["#gostergeler", '[popovertarget="yardim"]', "#tarih-ac"]) {
    await s.ogeyeTikla(m); await bos(); await topla(); await s.tus("Escape");
  }
  await s.ogeyeTikla("#gostergeler"); await s.ogeyeTikla("#hacim-profili-ac"); await s.bekle(300); await topla(); await s.tus("Escape");
  await cizimeTikla(92, 44000); await topla();
  await s.ogeyeTikla(K("renk")); await bos(); await topla(); await s.tus("Escape");
  await s.ogeyeTikla(K("dolgu")); await bos(); await topla(); await s.tus("Escape");
  await s.ogeyeTikla('#cizim-cubugu [data-stil="sablon"]'); await bos(); await topla(); await s.tus("Escape"); await s.tus("Escape");
  await cizimeTikla(55, 43400); await topla();
  await s.ogeyeTikla('#cizim-cubugu [data-cubuk="ayar"]'); await bos(); await topla();
  await s.tus("Escape"); await s.tus("Escape");
  await cizimeTikla(130, 42600); await topla(); await s.tus("Escape");
  await cizimeTikla(70, 45250.5); await topla(); await s.tus("Escape");
  const h = await s.calistir(() => { const c = cizimler().find((x) => x.id === "h1"), k = haKutu(c), r = document.querySelector("#grafik").getBoundingClientRect(); return { x: r.left + (k.sol + k.sag) / 2, y: r.top + (k.ust + k.alt) / 2 }; });
  await s.tikla(h.x, h.y); await bos(); await topla();
  await s.ciftTikla(h.x, h.y); await bos(); await topla(); await s.tus("Escape"); await s.tus("Escape");
  // İşlem kartı: hazır, bekleyen, açık, küçük; bildirimler (dört tür).
  await s.tus("l");
  await s.tikla(g.x + g.w * 0.55, g.y + g.h * 0.62); await bos(); await topla();
  await s.ogeyeTikla('#islem-karti [data-kart="kucult"]'); await topla();
  await s.ogeyeTikla('#islem-karti [data-kart="buyut"]');
  await s.tus("ArrowRight"); await bos(); await topla();
  await s.calistir(() => { for (const tur of ["info", "success", "warning", "error"]) bildir("deneme " + tur, tur); });
  await topla();
  await s.tus("Delete"); await s.kare(3); await topla();
  // Başlangıç seçimi, oynatma, replay kapalı, dar ekran.
  await s.tus("r"); await s.fare("mouseMoved", g.x + 700, g.y + 300); await topla(); await s.tus("Escape");
  await s.tus(" "); await s.bekle(300); await topla(); await s.tus(" ");
  await s.ogeyeTikla("#replay-bitir"); await s.bekleKosul(() => !durum.replay, { ad: "bitir" }); await topla();
  await s.boyut(820, 700); await s.kare(3); await topla(); await s.boyut(1400, 900);

  // 2. Güncel
  const { s: derleyici, metin } = await uret(t);
  const dosya = fs.readFileSync(path.join(t.kok, DOSYA), "utf8").replace(/\r\n/g, "\n");
  t.dogru(dosya === metin, `${DOSYA} güncel (değilse: node test/kos.js test/araclar/tw-uret.js)`);

  const liste = [...siniflar].sort();
  t.bilgi(`sahnelerde ${liste.length} farklı sınıf`);
  // Derleyici canlı sınıflardan ne üretirse, hazır dosyada aynı bağlamda (katman, @media, iç içe kural) aynı seçici ve
  // aynı bildirimlerle bulunmalı. Karşılaştırma tarayıcının kendi CSS ayrıştırıcısıyla (CSSOM) yapılır.
  const canli = await derleyici.calistir((a) => window.derle(a), liste);
  const eksik = await derleyici.calistir((canli, hazir) => {
    const kurallar = (metin) => {
      const sayfa = new CSSStyleSheet();
      sayfa.replaceSync(metin);
      const m = new Map();
      const gez = (liste, yer) => {
        for (const r of liste) {
          let ad = null;
          if (r instanceof CSSStyleRule) ad = yer + " " + r.selectorText;
          else if (r instanceof CSSPropertyRule) ad = yer + " @property " + r.name;
          else if (r instanceof CSSLayerStatementRule) ad = yer + " @layer " + [...r.nameList].join(",");
          else if (r instanceof CSSLayerBlockRule) ad = yer + " @layer " + r.name;
          else if (r instanceof CSSMediaRule) ad = yer + " @media " + r.conditionText;
          else if (r instanceof CSSSupportsRule) ad = yer + " @supports " + r.conditionText;
          else ad = yer + " " + r.cssText.slice(0, 80);
          if (!m.has(ad)) m.set(ad, new Set());
          const st = r.style;
          if (st) for (let i = 0; i < st.length; i++) m.get(ad).add(st[i] + ":" + st.getPropertyValue(st[i]).trim());
          if (r instanceof CSSPropertyRule) m.get(ad).add(`${r.syntax}|${r.inherits}|${r.initialValue}`);
          if (r.cssRules) gez(r.cssRules, ad);
        }
      };
      gez(sayfa.cssRules, "");
      return m;
    };
    const a = kurallar(canli), b = kurallar(hazir), eksik = [];
    for (const [ad, bildirimler] of a) {
      if (!b.has(ad)) { eksik.push(ad); continue; }
      for (const d of bildirimler) if (!b.get(ad).has(d)) eksik.push(`${ad} { ${d} }`);
    }
    return { eksik, canli: a.size, hazir: b.size };
  }, canli, dosya);
  t.bilgi(`derleyicinin canlı sınıflardan ürettiği ${eksik.canli} kural, hazır dosyada ${eksik.hazir} kural`);
  t.esit(eksik.eksik, [], "canlı sınıfların bütün kuralları hazır dosyada");

  t.esit(s.hatalar, [], "sayfada hata yok");
  t.esit(derleyici.hatalar, [], "derleyici sayfasında hata yok");
};
module.exports.zamanAsimi = 180000;
