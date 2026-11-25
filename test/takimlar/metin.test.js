"use strict";

// Metin aracı (js/cizim/araclar/metin.js): oluşturma + çok satırlı yazma, odak kaybı ve Enter/Shift+Enter,
// Esc ve boş metnin atılması, çift tıkla yeniden düzenleme, isabetin metin kutusunun alanında olması,
// stil alanları, taşıma, silme, kalıcılık ve zaman dilimi değişimi.
const {
  DEPO, replayKonumu, ac, yenile, veriBekle, yer, nokta, fiyat, zamanIndeksi,
  depoOku, cizimListesi, degerYaz,
} = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);
  const g = await s.kutu("#grafik");

  const liste = () => cizimListesi(s);
  const bul = async (id) => (await liste()).find((c) => c.id === id);
  const hal = () => s.calistir(() => ({
    arac: cizim.arac,
    secili: cizim.secili,
    duzenleyici: !!document.querySelector(".metin-duzenle-girdi"),
  }));
  const yakin = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  const noktaYeri = async (n) => nokta(s, await zamanIndeksi(s, n.t), n.p);
  const kutuOlcusu = (id) => s.calistir((id) => {
    const c = cizim.depo[durum.parite].find((x) => x.id === id);
    if (!c) return null;
    const k = metinKutusu(c, cizimStili(c));
    if (!k) return null;
    const r = document.querySelector("#grafik").getBoundingClientRect();
    return {
      ...k,
      sayfaOrtaX: Math.round(r.left + (k.sol + k.sag) / 2),
      sayfaOrtaY: Math.round(r.top + (k.ust + k.alt) / 2),
      sayfaNoktaX: Math.round(r.left + k.x),
      sayfaNoktaY: Math.round(r.top + k.y),
      grafikSol: r.left,
      grafikUst: r.top,
    };
  }, id);

  // ─── Araç çubuğu, kısayol ve yazı boyutu hesabı ────────────────────────────
  t.esit(
    await s.calistir(() => {
      const b = document.querySelector('#araclar [data-arac="metin"]');
      return b ? [b.dataset.arac, b.dataset.ipucu, b.dataset.tus, b.disabled] : null;
    }),
    ["metin", "Metin", "X", false],
    "araç çubuğunda Metin düğmesi ve X kısayolu var",
  );
  t.esit(
    await s.calistir(() => [1, 2, 3, 4, 12, 14, 16, 20].map((d) => metinYaziBoyutu({ boyut: d }))),
    [12, 14, 16, 20, 12, 14, 16, 20],
    "yazı boyutu 4 kademeyi 12/14/16/20 px'e eşler",
  );
  t.esit(
    await s.calistir(() => cizimStili({ tur: "metin" }).renk === masaRengi("cizim")),
    true,
    "varsayılan yazı rengi --m-cizim",
  );

  // ─── Oluşturma + çok satırlı yazma (Shift+Enter yeni satır, Enter kaydet) ──
  await s.tus("x");
  t.esit((await hal()).arac, "metin", "X kısayolu Metin aracını seçer");
  const pA = await yer(s, i0 - 25, 0.45);
  await s.tikla(pA.x, pA.y);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "düzenleyici açıldı" });
  t.esit(
    await s.calistir(() => document.activeElement.classList.contains("metin-duzenle-girdi")),
    true,
    "grafiğe tıklayınca metin düzenleme açılır ve odaklanır",
  );
  await s.yaz("Destek");
  await s.tus("Enter", { shift: true });
  await s.yaz("bölgesi");
  await s.tus("Enter");
  await s.kare(2);

  let l = await liste();
  const M1 = l[0];
  t.esit(l.length, 1, "Enter basılınca çizim kaydedilir");
  t.esit(M1.tur, "metin", "çizim türü metin");
  t.esit(M1.metin, "Destek\nbölgesi", "çok satırlı metin \\n ile c.metin alanında saklanır");
  t.dogru(M1.n[0].t === pA.t && yakin(M1.n[0].p, pA.p), "çizim tıklanan noktaya yerleşir");
  t.esit([(await hal()).secili, (await hal()).arac], [M1.id, "imlec"], "kaydedince seçili olur ve imlece döner");
  t.esit((await depoOku(s, DEPO.cizim)).BTCUSDT[0].metin, "Destek\nbölgesi", "tarayıcı deposuna yazılır");

  // ─── Odak kaybı (blur / dışarı tık) ile kaydetme ───────────────────────────
  await s.tus("x");
  const pB = await yer(s, i0 - 65, 0.35);
  await s.tikla(pB.x, pB.y);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "ikinci düzenleyici" });
  await s.yaz("Kırılım");
  await s.calistir(() => document.querySelector(".metin-duzenle-girdi").blur());
  await s.kare(2);
  l = await liste();
  const M2 = l[1];
  t.esit([l.length, M2?.metin, (await hal()).duzenleyici], [2, "Kırılım", false], "odak kaybı metni kaydeder ve kutuyu kapatır");

  // ─── Boş metin ve Esc iptali ───────────────────────────────────────────────
  const pBos = await yer(s, i0 - 45, 0.55);
  await s.tus("x");
  await s.tikla(pBos.x, pBos.y);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "boş Enter testi" });
  await s.tus("Enter");
  await s.kare(2);
  t.esit((await liste()).length, 2, "boş metin Enter ile kaydedilmez");

  await s.tus("x");
  await s.tikla(pBos.x, pBos.y);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "boşluk blur testi" });
  await s.yaz("   ");
  await s.calistir(() => document.querySelector(".metin-duzenle-girdi").blur());
  await s.kare(2);
  t.esit((await liste()).length, 2, "yalnız boşluk bırakılan metin kaydedilmez");

  await s.tus("x");
  await s.tikla(pBos.x, pBos.y);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "Esc iptal testi" });
  await s.yaz("İptal edilecek");
  await s.tus("Escape");
  await s.kare(2);
  t.esit([(await liste()).length, (await hal()).duzenleyici], [2, false], "Esc ile yeni çizim atılır");

  // ─── Elle hesaplanan kutu geometrisi + isabet testi ────────────────────────
  const k1 = await kutuOlcusu(M1.id);
  const beklenenSatirH = Math.round(14 * 1.35); // 19 px
  const beklenenH = 2 * beklenenSatirH + 8;    // 2 * 19 + 4*2 = 46 px
  t.esit(
    [k1.boyut, k1.satirH, k1.yukseklik, Math.round(k1.sol - k1.x), Math.round(k1.y - k1.alt)],
    [14, beklenenSatirH, beklenenH, 4, 4],
    "metin kutusu noktanın sağ-üstünde ve elle hesaplanan yükseklikte",
  );

  // Kutunun dışına tıkla -> seçimi bırak; kutunun ortasına tıkla -> seçilir.
  await s.tikla(g.x + 120, g.y + 120);
  t.esit((await hal()).secili, null, "boş yere tıklayınca seçim kalkar");
  const isabetDisi = await s.calistir((id, k) => {
    const c = cizim.depo[durum.parite].find((x) => x.id === id);
    const t = cizim.turler.metin;
    return [
      t.isabet(c, (k.sol + k.sag) / 2, (k.ust + k.alt) / 2),
      t.isabet(c, k.x - 20, k.y + 20),
      t.isabet(c, k.sag + 20, (k.ust + k.alt) / 2),
      t.isabet(c, (k.sol + k.sag) / 2, k.ust - 20),
    ];
  }, M1.id, k1);
  t.esit(isabetDisi, ["govde", null, null, null], "isabet yalnız metin kutusunun alanında");

  await s.tikla(k1.sayfaNoktaX - 20, k1.sayfaNoktaY + 20);
  t.esit((await hal()).secili, null, "noktanın sol-altına tıklamak çizimi seçmez");
  await s.tikla(k1.sayfaOrtaX, k1.sayfaOrtaY);
  t.esit((await hal()).secili, M1.id, "metin kutusunun alanına tıklamak çizimi seçer");

  // ─── Stil alanları (ikinci satır) ─────────────────────────────────────────
  t.esit(
    await s.calistir(() => {
      const el = document.querySelector("#cizim-ayar");
      return [
        el.querySelector("span").textContent.trim(),
        [...el.querySelectorAll("[data-stil-alan]")].map((x) => `${x.dataset.stilAlan}:${x.dataset.stilTip}`),
        !!el.querySelector('[data-cubuk="ayar"]'),
        !!el.querySelector('[data-stil="sablon"]'),
      ];
    }),
    ["Metin", ["renk:renk", "dolgu:dolgu", "boyut:kalinlik"], false, true],
    "ikinci satırda yazı rengi, arka plan dolgusu, yazı boyutu ve şablon var (dişli yok)",
  );

  // Boyut kademesi 4 (20 px) ve arka plan dolgusu + saydamlık.
  await s.ogeyeTikla('#cizim-ayar [data-stil-alan="boyut"]');
  await s.ogeyeTikla('.bl-liste-satir[data-deger="4"]');
  await s.ogeyeTikla('#cizim-ayar [data-stil-alan="dolgu"]');
  await s.ogeyeTikla('.bl-renk-palet [data-renk="#2962ff"]');
  await degerYaz(s, ".bl-renk-saydam-kaydirici", "35");
  await s.tus("Escape");
  await s.kare(2);

  const k1Buyuk = await kutuOlcusu(M1.id);
  const beklenenBuyukSatirH = Math.round(20 * 1.35); // 27 px
  const beklenenBuyukH = 2 * beklenenBuyukSatirH + 8; // 62 px
  t.esit(
    [k1Buyuk.boyut, k1Buyuk.satirH, k1Buyuk.yukseklik, (await bul(M1.id)).stil],
    [20, beklenenBuyukSatirH, beklenenBuyukH, { boyut: 4, dolgu: "#2962ff", dolguSaydamlik: 0.35 }],
    "yazı boyutu 20 px ve arka plan dolgusu/saydamlığı uygulanır ve kaydedilir",
  );

  // ─── Çift tıkla yeniden düzenleme + boş bırakılınca silinme ─────────────────
  await s.ciftTikla(k1Buyuk.sayfaOrtaX, k1Buyuk.sayfaOrtaY);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "çift tık düzenleyici" });
  t.esit(
    await s.calistir(() => document.querySelector(".metin-duzenle-girdi").value),
    "Destek\nbölgesi",
    "çift tık mevcut metni düzenleyiciye getirir",
  );
  await s.tus("Escape");
  await s.kare(2);
  t.esit((await bul(M1.id)).metin, "Destek\nbölgesi", "yeniden düzenlemede Esc eski metni korur");

  await s.ciftTikla(k1Buyuk.sayfaOrtaX, k1Buyuk.sayfaOrtaY);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "çift tık güncelleme" });
  await s.calistir(() => { document.querySelector(".metin-duzenle-girdi").value = ""; });
  await s.yaz("Güncel\nnot");
  await s.tus("Enter");
  await s.kare(2);
  t.esit((await bul(M1.id)).metin, "Güncel\nnot", "çift tık sonrası Enter yeni metni kaydeder");

  // İkinci çizime çift tık yapıp boş bırak -> silinir (boş metinli çizim kaydedilmez).
  const k2 = await kutuOlcusu(M2.id);
  await s.ciftTikla(k2.sayfaOrtaX, k2.sayfaOrtaY);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "boşaltarak silme" });
  await s.calistir(() => { document.querySelector(".metin-duzenle-girdi").value = "   "; });
  await s.tus("Enter");
  await s.kare(2);
  t.esit([(await liste()).length, await bul(M2.id)], [1, undefined], "yeniden düzenlemede metin boş bırakılırsa çizim silinir");

  // ─── Taşıma (gövde sürükleme) ──────────────────────────────────────────────
  const m1Once = await bul(M1.id);
  const k1Once = await kutuOlcusu(M1.id);
  const dp = (await fiyat(s, k1Once.sayfaOrtaY + 35)) - (await fiyat(s, k1Once.sayfaOrtaY));
  const mumG = await s.calistir(() => diziX(durum.i) - diziX(durum.i - 1));
  await s.surukle(k1Once.sayfaOrtaX, k1Once.sayfaOrtaY, Math.round(k1Once.sayfaOrtaX + 4 * mumG), k1Once.sayfaOrtaY + 35);
  await s.kare(2);
  const m1Sonra = await bul(M1.id);
  const beklenenT = await s.calistir(
    (tt, adim) => durum.mumlar[durum.mumlar.findIndex((m) => m[0] === tt) + adim][0],
    m1Once.n[0].t,
    4,
  );
  t.dogru(
    m1Sonra.n[0].t === beklenenT && yakin(m1Sonra.n[0].p, m1Once.n[0].p + dp),
    `metin kutusundan sürüklenince nokta taşınır (${JSON.stringify(m1Sonra.n[0])})`,
  );

  // ─── Kalıcılık ve zaman dilimi değişimi ────────────────────────────────────
  await yenile(s);
  const m1Yenile = await bul(M1.id);
  t.esit(
    [m1Yenile.metin, m1Yenile.stil, m1Yenile.n],
    [m1Sonra.metin, m1Sonra.stil, m1Sonra.n],
    "yenilemede metin, stil ve konum korunur",
  );
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await veriBekle(s, "BTCUSDT", "1h");
  await s.calistir(() => document.activeElement.blur());
  const k1Saatlik = await kutuOlcusu(M1.id);
  await s.tikla(k1Saatlik.sayfaOrtaX, k1Saatlik.sayfaOrtaY);
  t.esit((await hal()).secili, M1.id, "zaman dilimi değişince de metin kutusu alanında seçilir");

  // ─── Silme (Delete ve sağ tık) ─────────────────────────────────────────────
  await s.tus("Delete");
  await s.kare(2);
  t.esit([(await liste()).length, (await hal()).secili], [0, null], "Delete seçili metin çizimini siler");

  // Sağ tık ile silme: yeni bir metin koy, sağ tıkla.
  await s.tus("x");
  const pC = await yer(s, await s.calistir(() => durum.i - 30), 0.4);
  await s.tikla(pC.x, pC.y);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "sağ tık testi" });
  await s.yaz("Silinecek");
  await s.tus("Enter");
  await s.kare(2);
  const M3 = (await liste()).at(-1);
  const k3 = await kutuOlcusu(M3.id);

  // Genel kilit açıkken çift tık metni düzenlemez (cizimKilitliMi); kilit kalkınca yine düzenler.
  await s.ogeyeTikla("#cizim-kilit");
  await s.kare(2);
  await s.ciftTikla(k3.sayfaOrtaX, k3.sayfaOrtaY);
  await s.kare(3);
  t.esit([(await hal()).duzenleyici, (await bul(M3.id)).metin], [false, "Silinecek"], "genel kilitte çift tık metin düzenleyiciyi açmaz");
  await s.ogeyeTikla("#cizim-kilit");
  await s.kare(2);
  await s.ciftTikla(k3.sayfaOrtaX, k3.sayfaOrtaY);
  await s.bekleKosul(() => !!document.querySelector(".metin-duzenle-girdi"), { ad: "kilit kalkınca düzenleyici" });
  t.esit((await hal()).duzenleyici, true, "kilit kalkınca çift tık düzenleyiciyi açar");
  await s.tus("Escape");
  await s.kare(2);
  t.esit((await bul(M3.id))?.metin, "Silinecek", "Esc düzenlemeyi bırakır, metin aynı");

  await s.sagTikla(k3.sayfaOrtaX, k3.sayfaOrtaY);
  await s.kare(2);
  t.esit((await liste()).length, 0, "sağ tık metin çizimini siler");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
