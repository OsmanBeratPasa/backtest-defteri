"use strict";

// Ekran görüntüsü (js/ekran-goruntusu.js): düğme küçük menü açar; Panoya kopyala, PNG indir,
// üst bilgi (parite, dilim, tarih [kör seansta gizli], strateji, not satırı), filigran, 1×/2×.
// Pano izni yoksa indirir ve söyler. Dosya adı biçimi aynı: replay-<parite>-<zd>-<yyyy-aa-gg-ss-dd>.png.
const { DEPO, SAAT, replayKonumu, ac, yenile, gorunur, bildirimler } = require("./_yardimci");

module.exports = async (t) => {
  const DEFTER = { stratejiler: [{ id: "s1", ad: "Kırılım" }], islemler: [] };
  const s = await ac(t, {
    [DEPO.konum]: replayKonumu(),
    [DEPO.defter]: DEFTER,
    [DEPO.ayar]: { stratejiId: "s1", sagSutun: true },
  });

  // İndirme yakalayıcı.
  await s.calistir(() => {
    window.__indirilen = [];
    HTMLAnchorElement.prototype.click = function () {
      window.__indirilen.push({ ad: this.download, href: this.href });
    };
  });

  const boyutAl = (href) => s.calistir(async (href) => {
    const r = await fetch(href);
    const b = await r.blob();
    const g = await createImageBitmap(b);
    return { w: g.width, h: g.height, tur: b.type, boyut: b.size };
  }, href);

  // 1) Düğme menü açar (hemen indirmez); Esc kapatır.
  t.dogru(await gorunur(s, "#ust-araclar #ekran-goruntusu"), "Ekran görüntüsü düğmesi #ust-araclar içinde");
  await s.ogeyeTikla("#ekran-goruntusu");
  await s.kare(1);
  t.esit([await gorunur(s, "#eg-menu"), await s.calistir(() => window.__indirilen.length)], [true, 0],
    "Düğmeye tık menü açar, doğrudan indirmez");
  await s.tus("Escape");
  await s.kare(1);
  t.esit(await gorunur(s, "#eg-menu"), false, "Esc menüyü kapatır");

  // 2) PNG indir (1×, çizim üst katmanda, tutamaksız, dosya adı biçimi aynı).
  await s.calistir(() => {
    const m = durum.mumlar, i = durum.i;
    const p = (Math.max(...m.slice(i - 30, i + 1).map((x) => x[2])) + Math.min(...m.slice(i - 30, i + 1).map((x) => x[3]))) / 2;
    cizim.depo.BTCUSDT = [{ id: "ss1", tur: "yatay", n: [{ t: m[i - 10][0], p }], stil: { renk: "#ff00ff", kalinlik: 3 } }];
    cizimKaydet();
    cizim.secili = "ss1";
    yenidenCiz();
  });
  await s.kare(2);
  await s.ogeyeTikla("#ekran-goruntusu");
  await s.ogeyeTikla("#eg-indir");
  await s.bekleKosul(() => window.__indirilen.length === 1, { ad: "1x indirme" });
  const ad1 = await s.calistir(() => window.__indirilen[0].ad);
  const b1 = await boyutAl(await s.calistir(() => window.__indirilen[0].href));
  t.dogru(/^replay-BTCUSDT-4h-\d{4}-\d\d-\d\d-\d\d-\d\d\.png$/.test(ad1), `Dosya adı biçimi korundu (${ad1})`);
  t.esit([b1.tur, await s.calistir(() => cizim.secili)], ["image/png", "ss1"], "PNG üretildi ve seçim çekim sonrası korundu");

  // 3) 2× çözünürlük.
  await s.ogeyeTikla("#ekran-goruntusu");
  await s.ogeyeTikla('[data-eg-olcek="2"]');
  await s.ogeyeTikla("#eg-indir");
  await s.bekleKosul(() => window.__indirilen.length === 2, { ad: "2x indirme" });
  const b2 = await boyutAl(await s.calistir(() => window.__indirilen[1].href));
  t.esit([b2.w, b2.h], [b1.w * 2, b1.h * 2], "2× görüntünün eni ve boyu 1×'in iki katı");

  // 4) Üst bilgi + not satırı + filigran (1×'e dön).
  await s.ogeyeTikla("#ekran-goruntusu");
  await s.ogeyeTikla('[data-eg-olcek="1"]');
  await s.ogeyeTikla("#eg-ust-bilgi");
  await s.ogeyeTikla("#eg-not");
  await s.yaz("Kırılım testi");
  await s.ogeyeTikla("#eg-filigran");
  await s.ogeyeTikla("#eg-indir");
  await s.bekleKosul(() => window.__indirilen.length === 3, { ad: "üst bilgili indirme" });
  const bUst = await boyutAl(await s.calistir(() => window.__indirilen[2].href));
  t.dogru(bUst.h > b1.h && bUst.w === b1.w, `Üst bilgi yüksekliği artırdı (${b1.h} → ${bUst.h})`);

  const ustNormal = await s.calistir(() => egUstBilgi("Kırılım testi"));
  t.esit([ustNormal.parite, ustNormal.zd, ustNormal.kor, ustNormal.strateji, ustNormal.not, ustNormal.tarih.includes("2024")],
    ["BTCUSDT", "4h", false, "Kırılım", "Kırılım testi", true],
    "Üst bilgi: parite, dilim, tarih, strateji ve not doğru");

  // Kör seansta tarih KESİNLİKLE gizli.
  await s.calistir(() => {
    const poz = cizim.depo.BTCUSDT;
    cizim.depo.BTCUSDT = [];
    korBaslat();
    cizim.depo.BTCUSDT = poz;
  });
  const ustKor = await s.calistir(() => egUstBilgi("Kör not"));
  t.esit([ustKor.kor, ustKor.tarih], [true, ""], "Kör seansta üst bilgi tarihi tamamen gizli");
  await s.calistir(() => korBitir());

  // 5) Panoya kopyala: başarı yolu (indirme yapmaz).
  await s.calistir(() => {
    window.__panoYazilan = [];
    window.__yedekClipboard = navigator.clipboard;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write: async (items) => { window.__panoYazilan.push(items.length); } },
    });
  });
  const indSayOnce = await s.calistir(() => window.__indirilen.length);
  await s.ogeyeTikla("#ekran-goruntusu");
  await s.ogeyeTikla("#eg-kopyala");
  await s.bekleKosul(() => window.__panoYazilan.length === 1, { ad: "pano yazımı" });
  t.esit(await s.calistir(() => window.__indirilen.length), indSayOnce, "Pano izni varken kopyalar, indirme yapmaz");

  // 6) Panoya kopyala: izin yok / red → otomatik indirir ve söyler.
  await s.calistir(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write: async () => { throw new DOMException("İzin reddedildi", "NotAllowedError"); } },
    });
  });
  await s.ogeyeTikla("#ekran-goruntusu");
  await s.ogeyeTikla("#eg-kopyala");
  await s.bekleKosul((n) => window.__indirilen.length === n + 1, { ad: "pano hatasında indirme" }, indSayOnce);
  t.dogru((await bildirimler(s)).some((m) => m.includes("Pano izni yok")), "Pano izni yokken indirir ve bildirir");

  // 7) Yenilemede seçenek kalıcılığı.
  await yenile(s);
  t.esit(await s.calistir(() => egAyarOku()), { ustBilgi: true, filigran: true, olcek: 1 }, "Seçenekler yenilemede korunur");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
