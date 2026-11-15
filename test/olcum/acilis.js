"use strict";

// Açılış ölçümü. Takım değildir ("bütün takımlar"a girmez); elle çalıştırılır:
//
//   node test/kos.js test/olcum/acilis.js
//
// İki sahne: (A) boş depo (ilk açılış: BTCUSDT 4h, replay kapalı) ve (B) kaldığı yer 15m replay (15m veri dosyası
// açılışta okunur). Her sahnede ilk yükleme ("soğuk": bu tarayıcı sürecinde sayfanın ilk açılışı) ve ardından
// SICAK_ADET yenileme ("sıcak") ölçülür; sıcakların ortancası yazılır. Tarayıcı süreci her koşuda yenidir: soğuk
// sayıyı birkaç koşuda karşılaştırmak için betik birkaç kez çalıştırılır.
//
// Ölçülenler (hepsi sayfanın kendi saatiyle, gezinmenin başından itibaren ms):
//   ilk boyama          tarayıcının ilk içerikli boyaması (first-contentful-paint)
//   grafik ilk çizim    veri grafiğe verildikten sonraki ilk karenin sonu (kütüphane mumları bu karede çizer)
//   etkileşime hazır    ilk çizim, son uzun görev (> 50 ms) ve Tailwind'in son derlemesi; hangisi sonra biterse
//   betikler            her <script>'in bir önceki kaynağın bitişinden kendi bitişine kadar geçen süresi
//                       (okuma + ayrıştırma + çalıştırma; sayfa betikleri sırayla çalıştığı için toplanabilir)
//   veriCoz             veri dosyasının çözülmesi (dosyanın ayrıştırılması hariç)
//   Tailwind            vendor/tailwind.js sayfadaysa derlemelerinin sayısı ve toplam süresi (kendi performance ölçüleri)
//   tarayıcı sayaçları  CDP Performance.getMetrics (belgenin açılışından beri): betik, stil hesabı, yerleşim süresi
// Sayfanın kodu değişmez; ölçüm, sayfadan önce çalışan bir betikle (Page.addScriptToEvaluateOnNewDocument) yapılır.
const { DEPO, SAAT } = require("../takimlar/_yardimci");

const SICAK_ADET = 6;

// Sayfadan önce çalışır. Kaynakların yüklenişini, rAF karelerini ve uzun görevleri kaydeder.
const KANCA = `(() => {
  const o = window.__acilis = { kaynak: [], uzun: [], veri: null, kareTs: null, ilkCizim: null, coz: [] };
  const yeni = (n) => {
    if (n.nodeName === "SCRIPT" && n.src || n.nodeName === "LINK" && n.rel === "stylesheet") {
      const k = { ad: n.getAttribute("src") || n.getAttribute("href"), tur: n.nodeName === "SCRIPT" ? "betik" : "stil" };
      o.kaynak.push(k);
      n.addEventListener("load", () => {
        k.bitti = performance.now();
        // veri.js yüklenince veriCoz sarılır: veri dosyaları onu adıyla çağırır.
        if (k.ad === "veri.js" && typeof window.veriCoz === "function") {
          const ham = window.veriCoz;
          const hamB = window.veriBase64Bayt;
          let b64 = 0;
          window.veriBase64Bayt = function (m) { const t = performance.now(); const r = hamB(m); b64 += performance.now() - t; return r; };
          window.veriCoz = function (p) { b64 = 0; const t = performance.now(); const r = ham(p); o.coz.push({ ms: performance.now() - t, b64, adet: r.length }); return r; };
        }
      });
    }
  };
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) yeni(n); })
    .observe(document, { childList: true, subtree: true });
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) o.uzun.push([e.startTime, e.duration]); })
    .observe({ type: "longtask", buffered: true }); } catch {}
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf((ts) => {
    try { return f(ts); } finally {
      if (o.kareTs == null && typeof durum !== "undefined" && durum && durum.mumlar) { o.kareTs = ts; o.veri = performance.now(); }
      if (ts === o.kareTs) o.ilkCizim = performance.now();
    }
  });
})();`;

module.exports = async (t) => {
  const s = await t.sayfa("about:blank");
  await s.cdp("Page.addScriptToEvaluateOnNewDocument", { source: KANCA });
  await s.cdp("Performance.enable", {});
  const adres = s.adres("replay.html");
  const yaz = (x) => (x == null ? "—" : x.toFixed(1).replace(".", ","));
  const ortanca = (d) => { const a = d.filter((x) => x != null).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
  const metrik = async () => Object.fromEntries((await s.cdp("Performance.getMetrics", {})).metrics.map((m) => [m.name, m.value]));

  async function olc() {
    await s.git(adres);
    // Sayfa sakinleşsin: veri gelsin, ilk kare çizilsin, Tailwind'in eşzamansız derlemeleri ve uzun görevler bitsin.
    await s.bekleKosul(() => window.__acilis?.ilkCizim != null, { ad: "ilk çizim", sure: 30000 });
    await s.bekle(1500);
    const m1 = await metrik();
    const r = await s.calistir(() => {
      const o = window.__acilis;
      const boya = Object.fromEntries(performance.getEntriesByType("paint").map((e) => [e.name, e.startTime]));
      const tw = performance.getEntriesByType("measure").filter((e) => /^Build #\d+ \(/.test(e.name));
      const nav = performance.getEntriesByType("navigation")[0];
      const uzunSon = o.uzun.reduce((a, [b, d]) => Math.max(a, b + d), 0);
      const twSon = tw.reduce((a, e) => Math.max(a, e.startTime + e.duration), 0);
      // Kaynakların sırayla geçen süresi: bir öncekinin bitişinden kendi bitişine (betikler sırayla çalışır).
      const sirali = o.kaynak.filter((k) => k.bitti != null).sort((a, b) => a.bitti - b.bitti);
      let once = 0;
      const kaynak = sirali.map((k) => { const ms = k.bitti - once; once = k.bitti; return { ad: k.ad, tur: k.tur, ms, bitti: k.bitti }; });
      return {
        fcp: boya["first-contentful-paint"] ?? null, fp: boya["first-paint"] ?? null,
        dcl: nav.domContentLoadedEventEnd, yuk: nav.loadEventEnd,
        veri: o.veri, ilkCizim: o.ilkCizim, hazir: Math.max(o.ilkCizim, uzunSon, twSon),
        uzun: o.uzun.map(([b, d]) => [Math.round(b), Math.round(d)]),
        tw: { adet: tw.length, ms: tw.reduce((a, e) => a + e.duration, 0), ilk: tw[0]?.duration ?? null, son: twSon || null },
        coz: o.coz, kaynak, fromBase64: typeof Uint8Array.fromBase64 === "function", twVar: !!document.querySelector('script[src="vendor/tailwind.js"]'),
      };
    });
    // Sayaçlar her gezinmede sıfırlanır: değerleri bu belgenin baştan beri toplamıdır.
    const fark = (ad) => (m1[ad] ?? 0) * 1000;
    r.sayac = { betik: fark("ScriptDuration"), stil: fark("RecalcStyleDuration"), yerlesim: fark("LayoutDuration"), gorev: fark("TaskDuration") };
    return r;
  }

  async function sahne(ad, depo) {
    // Depo boş sayfada (about:blank'in deposu yok) yazılamaz: önce sayfa açılır, depo yazılır, sonra ölçülür.
    // Böylece "soğuk" ölçüm bu sahnenin ilk açılışı değil, bu süreçte replay.html'in ikinci açılışı olur; tarayıcının
    // ilk açılışı (gerçek soğuk) ilk sahnenin ilk ölçümüdür.
    if (depo) {
      await s.calistir((d) => { localStorage.clear(); for (const [a, v] of Object.entries(d)) localStorage.setItem(a, JSON.stringify(v)); }, depo);
    }
    const olcumler = [];
    for (let k = 0; k <= SICAK_ADET; k++) olcumler.push(await olc());
    const soguk = olcumler[0], sicak = olcumler.slice(1);
    const o = (f) => ortanca(sicak.map(f));
    t.bilgi(`── ${ad} ── (Tailwind tarayıcıda: ${soguk.twVar ? "evet" : "hayır"})`);
    t.bilgi(`                     ilk açılış  | sıcak (ortanca ${SICAK_ADET})`);
    for (const [baslik, f] of [["ilk boyama (FCP)", (x) => x.fcp], ["DOMContentLoaded", (x) => x.dcl], ["load", (x) => x.yuk],
      ["veri hazır", (x) => x.veri], ["grafik ilk çizim", (x) => x.ilkCizim], ["etkileşime hazır", (x) => x.hazir]]) {
      t.bilgi(`  ${baslik.padEnd(18)} ${yaz(f(soguk)).padStart(9)} ms | ${yaz(o(f)).padStart(9)} ms`);
    }
    t.bilgi(`  Tailwind derleme: ilk açılış ${soguk.tw.adet} kez ${yaz(soguk.tw.ms)} ms (ilki ${yaz(soguk.tw.ilk)}); sıcak ${yaz(o((x) => x.tw.ms))} ms`);
    t.bilgi(`  uzun görevler (ilk açılış, [başlangıç, süre]): ${JSON.stringify(soguk.uzun)}`);
    t.bilgi(`  tarayıcı sayaçları (sıcak): betik ${yaz(o((x) => x.sayac.betik))} · stil hesabı ${yaz(o((x) => x.sayac.stil))} · yerleşim ${yaz(o((x) => x.sayac.yerlesim))} · görev ${yaz(o((x) => x.sayac.gorev))} ms`);
    t.bilgi(`  veriCoz (sıcak; içinde base64 çözme): ${sicak[0].coz.map((c) => { const d = (f) => ortanca(sicak.map((x) => f(x.coz.find((e) => e.adet === c.adet)))); return `${c.adet} mum ${yaz(d((e) => e?.ms))} ms (base64 ${yaz(d((e) => e?.b64))} ms)`; }).join(", ") || "—"}` +
      ` · Uint8Array.fromBase64: ${soguk.fromBase64 ? "var" : "yok (atob)"}`);
    // Kaynak başına (sıcak ortanca), 1 ms'den uzun sürenler.
    const adlar = sicak[0].kaynak.map((k) => k.ad);
    const satirlar = adlar.map((a) => [a, o((x) => x.kaynak.find((k) => k.ad === a)?.ms)]).filter(([, ms]) => ms >= 1);
    t.bilgi(`  kaynaklar (sıcak, ≥ 1 ms): ${satirlar.map(([a, ms]) => `${a} ${yaz(ms)}`).join(" · ")}`);
    t.esit(s.hatalar, [], `${ad}: sayfada hata yok`);
    return { soguk, sicak };
  }

  await sahne("A: ilk açılış (boş depo, 4h, replay kapalı)", null);
  await sahne("B: kaldığı yer 15m replay", { [DEPO.konum]: { parite: "BTCUSDT", zd: "15m", replay: true, saat: SAAT } });
  // C: hacim profili göstergesi açık, 4h: profil 15m mumlarından hesaplanır, 15m dosyası açılışta (ilk çizimden sonra) istenir.
  await sahne("C: 4h replay, hacim profili açık", { [DEPO.konum]: { parite: "BTCUSDT", zd: "4h", replay: true, saat: SAAT },
    [DEPO.ayar]: { gosterge: { "hacim-profili": true } } });
};
module.exports.zamanAsimi = 300000;
