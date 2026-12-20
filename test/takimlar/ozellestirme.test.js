"use strict";

// Özelleştirme arayüzü (js/cizim/stil.js + seçili çizim çubuğu, js/cizim/cubuk.js): çubuktaki kontrollerle renk,
// dolgu + opaklık, kalınlık, çizgi tipi; kutunun hazır renkleri, metni ve "sağa uzat"ı; şablon kaydet / uygula / sil;
// varsayılan yap / varsayılana dön; yatay çizgi, çapalı VWAP ve polyline; Fibonacci ve sürükleme sırasında çubuk;
// yenilemeden sonra kalıcılık; koyu tema. Hepsi gerçek fare ve klavyeyle.
const { DEPO, SAAT, replayKonumu, ac, yenile, depoOku, nokta, degerYaz, gorunur, bildirimler } = require("./_yardimci");

const S = 14400, T = (k) => SAAT - k * S;
// Kutunun varsayılan stili (Tur 7, Masa): --m-cizim rengi, %10 dolgu. Rengin değeri açık temada okunur (aşağıda).
let VARSAYILAN = null;

module.exports = async (t) => {
  const CIZIMLER = { BTCUSDT: [
    { id: "y1", tur: "yatay", n: [{ t: T(70), p: 45250 }] },
    { id: "k1", tur: "kutu", n: [{ t: T(100), p: 44500 }, { t: T(85), p: 43500 }] },
    { id: "k2", tur: "kutu", n: [{ t: T(60), p: 44500 }, { t: T(50), p: 43500 }] },
    { id: "p1", tur: "polyline", n: [{ t: T(140), p: 43000 }, { t: T(130), p: 42000 }, { t: T(120), p: 43000 }], kapali: true },
    { id: "a1", tur: "avwap", n: [{ t: T(30), p: 43900 }] },
    { id: "f1", tur: "fib", n: [{ t: T(40), p: 42000 }, { t: T(32), p: 44800 }] },
  ] };
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: CIZIMLER });
  await s.tema(false);
  await s.kare(3);
  const i0 = await s.calistir(() => durum.i);
  const cz = await s.calistir(() => masaRengi("cizim"));
  t.esit(cz, "#6b6b6b", "açık temada çizimin varsayılan rengi --m-cizim");
  VARSAYILAN = { renk: cz, kalinlik: 1, cizgi: "duz", dolgu: cz, dolguSaydamlik: 0.1 };

  const cizimi = (id) => s.calistir((id) => JSON.parse(JSON.stringify(cizim.depo.BTCUSDT.find((x) => x.id === id) ?? null)), id);
  const stil = (id) => s.calistir((id) => cizimStili(cizim.depo.BTCUSDT.find((x) => x.id === id)), id);
  const kayitli = async (id) => (await depoOku(s, DEPO.cizim)).BTCUSDT.find((x) => x.id === id);
  const secili = () => s.calistir(() => cizim.secili);
  const say = (secici) => s.calistir((sc) => document.querySelectorAll(sc).length, secici);
  // Çubuk: [ad, stil kontrolleri (alan:tip), hazır renk adları, şablon düğmesi var mı, çubuğun kendi düğmeleri]
  const cubuk = () => s.calistir(() => {
    const el = document.querySelector("#cizim-ayar");
    if (!document.querySelector("#satir").classList.contains("secili")) return null;
    return [el.querySelector("span").textContent.trim(),
      [...el.querySelectorAll("[data-stil-alan]")].map((k) => `${k.dataset.stilAlan}:${k.dataset.stilTip}`),
      [...el.querySelectorAll("[data-hazir]")].map((k) => k.dataset.hazir),
      !!el.querySelector('[data-stil="sablon"]'),
      [...el.querySelectorAll('button[data-cubuk]:not([data-cubuk="birak"])')].map((b) => b.getAttribute("aria-label") || b.textContent.trim())];
  });
  const K = (alan) => `#cizim-ayar [data-stil-alan="${alan}"]`;
  const SABLON = '#cizim-ayar [data-stil="sablon"]';
  // Çizimin içine (j. mum, p fiyatı) tıklar.
  const tikla = async (geri, p) => { const n = await nokta(s, i0 - geri, p); await s.tikla(n.x, n.y); await s.kare(); return n; };
  // Yazısı `yazi` ile başlayan öğeye tıklar (menü satırları).
  const yaziyaTikla = async (secici, yazi) => {
    const k = await s.calistir((sc, y) => {
      const el = [...document.querySelectorAll(sc)].find((e) => e.textContent.trim().startsWith(y));
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, secici, yazi);
    if (!k) throw new Error(`Öğe yok: ${secici} "${yazi}"`);
    await s.tikla(k.x, k.y);
  };
  const paletten = async (alan, renk) => {
    await s.ogeyeTikla(K(alan));
    await s.ogeyeTikla(`.bl-renk-palet [data-renk="${renk}"]`);
  };
  const listeden = async (alan, deger) => {
    await s.ogeyeTikla(K(alan));
    await s.ogeyeTikla(`.bl-liste-satir[data-deger="${deger}"]`);
  };

  // ─── Kutu: çubuk ───────────────────────────────────────────────────────────
  await tikla(92, 44000);
  t.esit(await secili(), "k1", "kutunun içine tıklamak seçer");
  t.esit(await cubuk(), ["Dikdörtgen", ["renk:renk", "dolgu:dolgu", "kalinlik:kalinlik", "cizgi:cizgi", "metin:metin", "metinHiza:hiza", "uzat:anahtar", "orta:anahtar"],
    ["Mavi", "Mor", "Yeşil", "Kırmızı", "Turuncu", "Sarı", "Gri"], true, ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]], "kutunun çubuğundaki stil, hazır renk, şablon ve çizim düğmeleri");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#cizim-ayar button")].every((b) => !!b.dataset.ipucu && !!(b.getAttribute("aria-label") || b.textContent.trim()))), true, "çubuktaki her düğmenin ipucu ve erişilebilir adı var");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#cizim-ayar [data-ipucu]")].map((b) => b.dataset.ipucu)),
    ["Kenar rengi", "Dolgu rengi ve opaklık", "Kalınlık", "Çizgi tipi", "Mavi", "Mor", "Yeşil", "Kırmızı", "Turuncu", "Sarı", "Gri", "Metin", "Metni sola hizala", "Metni ortala", "Metni sağa hizala", "Sağa uzat", "Orta çizgi (%50)", "Şablon", "Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil", "Seçimi bırak"], "ipuçları");
  t.esit(await s.calistir(() => document.querySelectorAll('#cizim-ayar [data-hazir].secili').length), 0, "varsayılan stil hiçbir hazır renge uymaz: işaretli yok");
  const b = await s.kutu("#cizim-ayar"), g = await s.kutu("#grafik"), sat = await s.kutu("#satir");
  // Ayarlar ikinci satırda: grafiğin üstünde (binmez), bilgi satırının yerinde, ince.
  t.dogru(b.y >= sat.y && b.y + b.h <= sat.y + sat.h + 0.5 && b.y + b.h <= g.y + 0.5 && b.h <= 32 && !(await s.calistir(() => document.querySelector("#bilgi-satiri").getBoundingClientRect().width)),
    `ayarlar ikinci satırda, grafiğin üstünde, ince; bilgi satırı gizli (${JSON.stringify(b)})`);
  // İpucu: düğmenin altında, sayfanın ipucu kutusunda.
  const sk = await s.kutu(SABLON);
  await s.fare("mouseMoved", sk.ox, sk.oy);
  await s.kare();
  t.esit(await s.calistir(() => { const el = document.querySelector("#ipucu"); return [el.hidden, el.textContent]; }), [false, "ŞablonKaydet, uygula, varsayılan yap"], "şablon düğmesinin ipucu");
  await s.calistir(() => { window.__dugme = document.querySelector('#cizim-ayar [data-stil-alan="renk"]'); });
  const ayniCubuk = () => s.calistir(() => window.__dugme === document.querySelector('#cizim-ayar [data-stil-alan="renk"]'));

  // ─── Kutu: renk, dolgu + opaklık, kalınlık, çizgi tipi ─────────────────────
  await paletten("renk", "#ff9800");
  t.esit([(await cizimi("k1")).stil, await kayitli("k1")], [{ renk: "#ff9800" }, await cizimi("k1")], "kenar rengi çizime işlenir ve kaydedilir");
  t.esit(await say(".bl-acilir .bl-renk-saydam:not(.bl-gizli)"), 0, "kenar renginde opaklık kaydırıcısı yok");
  await s.tus("Escape");
  t.esit([await say(".bl-acilir"), await secili()], [0, "k1"], "Esc renk seçiciyi kapatır, seçim kalır");
  await paletten("dolgu", "#2962ff");
  t.esit(await say(".bl-acilir .bl-renk-saydam:not(.bl-gizli)"), 1, "dolguda opaklık kaydırıcısı var");
  await degerYaz(s, ".bl-renk-saydam-kaydirici", "40");
  t.esit((await cizimi("k1")).stil, { renk: "#ff9800", dolgu: "#2962ff", dolguSaydamlik: 0.4 }, "dolgu rengi ve opaklık");
  await s.tus("Escape");
  await listeden("kalinlik", 3);
  await listeden("cizgi", "kesik");
  t.esit(await stil("k1"), { renk: "#ff9800", kalinlik: 3, cizgi: "kesik", dolgu: "#2962ff", dolguSaydamlik: 0.4 }, "kalınlık ve çizgi tipi");
  t.esit(await kayitli("k1"), await cizimi("k1"), "hepsi tarayıcı deposunda");
  t.esit(await ayniCubuk(), true, "stil değişince çubuk yeniden kurulmaz");
  t.esit((await stil("k2")), VARSAYILAN, "öbür kutu etkilenmez");

  // ─── Hazır renkler ─────────────────────────────────────────────────────────
  await s.ogeyeTikla('#cizim-ayar [data-hazir="Yeşil"]');
  t.esit(await stil("k1"), { renk: "#089981", kalinlik: 3, cizgi: "kesik", dolgu: "#089981", dolguSaydamlik: 0.4 }, "hazır renk: kenar ve dolgu tek tıkla; opaklık, kalınlık, çizgi tipi aynı kalır");
  t.esit(await s.calistir(() => [document.querySelector('#cizim-ayar [data-stil-alan="renk"]').dataset.renk, document.querySelector('#cizim-ayar [data-stil-alan="dolgu"]').dataset.renk,
    [...document.querySelectorAll("#cizim-ayar [data-hazir].secili")].map((k) => k.dataset.hazir)]), ["#089981", "#089981", ["Yeşil"]], "kontroller yerinde güncellenir, seçilen hazır renk işaretlenir");
  t.esit(await ayniCubuk(), true, "hazır renk çubuğu yeniden kurmaz");

  // ─── Sağa uzat ─────────────────────────────────────────────────────────────
  await s.ogeyeTikla(K("uzat"));
  t.esit([(await stil("k1")).uzat, await s.calistir(() => document.querySelector('#cizim-ayar [data-stil-alan="uzat"]').classList.contains("bl-aktif"))], [true, true], "sağa uzat açılır, düğmesi işaretli");
  await tikla(75, 46500);
  t.esit([await secili(), await cubuk()], [null, null], "boş yere tık seçimi bırakır, çubuk gizlenir");
  await tikla(75, 43600);
  t.esit(await secili(), "k1", "uzatılmış kutu sağdaki uzantısından da seçilir");
  await s.ogeyeTikla(K("uzat"));
  await tikla(75, 46500);
  await tikla(75, 43600);
  t.dogru((await secili()) !== "k1" && !(await stil("k1")).uzat, "uzatma kapanınca uzantı tıklanmaz");

  // ─── Metin ─────────────────────────────────────────────────────────────────
  await tikla(92, 44000);
  await s.ogeyeTikla(K("metin"));
  t.esit(await s.calistir(() => document.activeElement.classList.contains("stil-metin-girdi")), true, "metin düğmesi yazı kutusunu açar, odak kutuda");
  await s.yaz("Talep bölgesi ");
  t.esit((await stil("k1")).metin, "Talep bölgesi ", "yazarken anında çizime işlenir");
  await s.tus("k");
  t.esit(await s.calistir(() => cizim.arac), "imlec", "kutu açıkken harf kısayolu çalışmaz: harf kutuya yazılır");
  await s.tus("Enter");
  t.esit([await say(".bl-acilir"), (await kayitli("k1")).stil.metin], [0, "Talep bölgesi k"], "Enter kapatır; baştaki/sondaki boşluk atılır, metin kaydedilir");
  const n1 = await nokta(s, i0 - 92, 44000);
  await s.ciftTikla(n1.x, n1.y);
  await s.kare();
  t.esit(await s.calistir(() => [document.activeElement.classList.contains("stil-metin-girdi"), document.activeElement.value]), [true, "Talep bölgesi k"], "kutuya çift tık metni düzenlemeye açar");
  await s.tus("Escape");
  await s.ekranGoruntusu(t.cikti("ozellestirme-acik-kutu.png"));

  // ─── Şablon: kaydet → başka kutuya uygula → sil ────────────────────────────
  await s.ogeyeTikla(SABLON);
  t.esit([await say(".bl-acilir .bl-menu"), await say(".bl-menu-sablon")], [1, 0], "şablon menüsü açılır, başta şablon yok");
  await yaziyaTikla(".bl-menu-oge", "Şablon olarak kaydet");
  await s.yaz("Bölge");
  await s.tus("Enter");
  const YESIL = { renk: "#089981", kalinlik: 3, cizgi: "kesik", dolgu: "#089981", dolguSaydamlik: 0.4, uzat: false };
  t.esit([await s.calistir(() => sablonlar("kutu")), (await depoOku(s, DEPO.ayar)).sablon], [[{ ad: "Bölge", stil: YESIL }], { kutu: [{ ad: "Bölge", stil: YESIL }] }], "şablon kaydedilir (metin şablona girmez)");
  t.esit(await say('.bl-menu-sablon[data-ad="Bölge"]'), 1, "kaydedilen şablon listede görünür");
  await s.ekranGoruntusu(t.cikti("ozellestirme-acik-sablon.png"));
  await s.tus("Escape");
  await tikla(55, 44000);
  t.esit(await secili(), "k2", "ikinci kutu seçilir");
  await s.ogeyeTikla(K("metin"));
  await s.yaz("Arz");
  await s.tus("Enter");
  await s.ogeyeTikla(SABLON);
  await s.ogeyeTikla('.bl-menu-sablon[data-ad="Bölge"] .bl-menu-oge');
  t.esit([await say(".bl-acilir"), (await cizimi("k2")).stil, await kayitli("k2")], [0, { ...YESIL, metin: "Arz" }, await cizimi("k2")], "şablon öbür kutuya uygulanır; kutunun kendi metni yerinde kalır");
  t.esit(await s.calistir(() => document.querySelector('#cizim-ayar [data-stil-alan="kalinlik"]').dataset.deger), "3", "şablondan sonra kontroller yeni stili gösterir");
  await s.ogeyeTikla(SABLON);
  await s.ogeyeTikla('.bl-menu-sablon[data-ad="Bölge"] .bl-menu-sil');
  await s.ogeyeTikla(".bl-menu .bl-evet");
  t.esit([await s.calistir(() => sablonlar("kutu")), (await depoOku(s, DEPO.ayar)).sablon ?? {}, await say(".bl-menu-sablon")], [[], {}, 0], "şablon silinir (depodan da)");
  t.esit((await stil("k2")).renk, "#089981", "silinen şablonu kullanmış kutu stilini korur");

  // ─── Varsayılan yap → yeni kutu → varsayılana dön ──────────────────────────
  await yaziyaTikla(".bl-menu-oge", "Varsayılan yap");
  t.esit([(await depoOku(s, DEPO.ayar)).stil.kutu, (await bildirimler(s)).some((x) => x.includes("bu stille başlayacak"))], [YESIL, true], "varsayılan yap: ayar.stil.kutu (metin hariç), bildirim");
  await s.tus("k");
  let a = await nokta(s, i0 - 25, 46800), c = await nokta(s, i0 - 15, 46300);
  await s.surukle(a.x, a.y, c.x, c.y);
  const yeni = await s.calistir(() => cizim.depo.BTCUSDT.at(-1));
  t.esit([yeni.tur, yeni.stil ?? null, await stil(yeni.id), await secili()], ["kutu", null, YESIL, yeni.id], "yeni kutu o stille başlar (kendi stili yok)");
  await s.ogeyeTikla(SABLON);
  await yaziyaTikla(".bl-menu-oge", "Varsayılana dön");
  t.esit([(await depoOku(s, DEPO.ayar)).stil?.kutu ?? null, await stil(yeni.id), (await stil("k2")).renk], [null, VARSAYILAN, "#089981"], "varsayılana dön: türün varsayılanı; kendi stili olan kutu etkilenmez");
  await s.calistir(() => stilYaz(cizim.depo.BTCUSDT.find((x) => x.id === "k2"), { renk: "#f23645" }));
  await tikla(55, 44000);
  await s.ogeyeTikla(SABLON);
  await yaziyaTikla(".bl-menu-oge", "Varsayılana dön");
  t.esit([(await cizimi("k2")).stil, await stil("k2")], [{ metin: "Arz" }, { ...VARSAYILAN, metin: "Arz" }], "varsayılana dön seçili kutunun kendi stilini de bırakır (metni kalır)");

  // ─── Sürüklerken çubuk gizli ───────────────────────────────────────────────
  a = await nokta(s, i0 - 55, 44000);
  await s.fare("mouseMoved", a.x, a.y);
  await s.fare("mousePressed", a.x, a.y, { button: "left", buttons: 1, clickCount: 1 });
  await s.fare("mouseMoved", a.x + 20, a.y + 10, { button: "left", buttons: 1 });
  t.esit(await gorunur(s, "#cizim-ayar"), false, "sürüklerken çubuk gizlenir");
  await s.fare("mouseReleased", a.x + 20, a.y + 10, { button: "left", buttons: 0, clickCount: 1 });
  t.esit([await gorunur(s, "#cizim-ayar"), (await cubuk())[0]], [true, "Dikdörtgen"], "bırakınca geri gelir");

  // ─── Yatay çizgi ───────────────────────────────────────────────────────────
  a = await nokta(s, i0 - 110, 45250);
  await s.tikla(a.x, a.y);
  t.esit([await secili(), await cubuk()], ["y1", ["Yatay çizgi", ["renk:renk", "kalinlik:kalinlik", "cizgi:cizgi", "alarm:anahtar"], [], true, ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]]], "yatay çizginin çubuğu");
  await paletten("renk", "#f23645");
  await s.tus("Escape");
  await listeden("kalinlik", 2);
  await listeden("cizgi", "nokta");
  t.esit([(await cizimi("y1")).stil, await s.calistir(() => cizim.turler.yatay.eksen(cizim.depo.BTCUSDT.find((x) => x.id === "y1")).renk)],
    [{ renk: "#f23645", kalinlik: 2, cizgi: "nokta" }, "#f23645"], "yatay çizgi: renk, kalınlık, çizgi tipi; eksen etiketi de o renkte");

  // ─── Çapalı VWAP ───────────────────────────────────────────────────────────
  a = await s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id), o = avwapDegerleri(c), j = o.bas + 10, r = document.querySelector("#grafik").getBoundingClientRect();
    return { x: Math.round(r.left + diziX(j)), y: Math.round(r.top + mumSerisi.priceToCoordinate(o.degerler[10])) };
  }, "a1");
  await s.tikla(a.x, a.y);
  t.esit([await secili(), await cubuk()], ["a1", ["Çapalı VWAP", ["renk:renk", "kalinlik:kalinlik", "cizgi:cizgi"], [], true, ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]]], "çapalı VWAP'ın çubuğu");
  await paletten("renk", "#2962ff");
  await s.tus("Escape");
  await listeden("kalinlik", 1);
  await listeden("cizgi", "kesik");
  t.esit((await cizimi("a1")).stil, { renk: "#2962ff", kalinlik: 1, cizgi: "kesik" }, "çapalı VWAP: renk, kalınlık, çizgi tipi");

  // ─── Polyline (stilAlanlari kendi dosyasında) ──────────────────────────────
  await tikla(130, 42700);
  t.esit([await secili(), await cubuk()], ["p1", ["Polyline", ["renk:renk", "dolgu:dolgu", "kalinlik:kalinlik", "cizgi:cizgi"], [], true, ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]]], "polyline'ın çubuğu");
  await s.ogeyeTikla(K("kalinlik"));
  t.esit(await s.calistir(() => [...document.querySelectorAll(".bl-liste-satir")].map((x) => x.dataset.deger)), ["1", "1.5", "2", "3", "4"], "polyline'ın 1,5 px varsayılanı kalınlık listesinde");
  await s.ogeyeTikla('.bl-liste-satir[data-deger="4"]');
  await paletten("dolgu", "#f23645");
  await s.tus("Escape");
  t.esit((await cizimi("p1")).stil, { kalinlik: 4, dolgu: "#f23645", dolguSaydamlik: 0.1 }, "polyline: kalınlık ve dolgu çubuktan değişir");

  // ─── Fibonacci: yalnızca ayar ve sil ───────────────────────────────────────
  await tikla(36, 43400);
  t.esit([await secili(), await cubuk()], ["f1", ["Fibonacci", [], [], false, ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]]], "Fibonacci'nin çubuğundaki çizim düğmeleri");

  // ─── Çubuktaki Sil ─────────────────────────────────────────────────────────
  await tikla(20, 46550);
  t.esit(await secili(), yeni.id, "yeni kutu seçilir");
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="sil"]');
  t.esit([await cizimi(yeni.id), await cubuk()], [null, null], "çubuktaki çöp kutuyu siler");

  // ─── Yenileme: stiller yerinde ─────────────────────────────────────────────
  const once = await s.calistir(() => JSON.stringify(cizim.depo.BTCUSDT));
  await yenile(s);
  t.esit(await s.calistir(() => JSON.stringify(cizim.depo.BTCUSDT)), once, "yenilemeden sonra çizimler ve stilleri aynen");
  t.esit(await stil("k1"), { renk: "#089981", kalinlik: 3, cizgi: "kesik", dolgu: "#089981", dolguSaydamlik: 0.4, uzat: false, metin: "Talep bölgesi k" }, "kutunun stili yerinde");
  await tikla(92, 44000);
  t.esit(await s.calistir(() => ["renk", "dolgu", "kalinlik", "cizgi"].map((a) => { const el = document.querySelector(`#cizim-ayar [data-stil-alan="${a}"]`); return el.dataset.renk || el.dataset.deger; })),
    ["#089981", "#089981", "3", "kesik"], "yenilemeden sonra çubuk kayıtlı stili gösterir");

  // ─── Koyu tema ─────────────────────────────────────────────────────────────
  await s.tema(true);
  await s.kare(4);
  t.esit(await s.calistir(() => document.documentElement.dataset.theme), "dark", "koyu tema");
  await s.ogeyeTikla(K("dolgu"));
  const renkli = await s.calistir(() => {
    const p = getComputedStyle(document.querySelector(".bl-acilir")), c = getComputedStyle(document.querySelector("#satir"));
    return [p.backgroundColor, c.backgroundColor];
  });
  // Satırın zemini color-mix ile (rgb ya da color(srgb …) olarak gelir): bileşenler 0–1 ya da 0–255.
  const parlak = (c) => { const v = c.match(/[\d.]+/g).map(Number).slice(0, 3); const k = v.some((x) => x > 1) ? 255 : 1; return (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / k; };
  // Tur 45: koyu panel rengi #0c0c0d (grafikle aynı); açılır pencere kenarlığı ve gölgesiyle ayrılır.
  t.dogru(renkli[0] === "rgb(12, 12, 13)" && parlak(renkli[1]) < 0.2, `koyu temada renk seçici Masa panel renginde, satır koyu (${renkli})`);
  await s.kare(8);
  await s.ekranGoruntusu(t.cikti("ozellestirme-koyu-renk.png"));
  await s.ogeyeTikla('.bl-renk-palet [data-renk="#9c27b0"]');
  await s.tus("Escape");
  t.esit((await stil("k1")).dolgu, "#9c27b0", "koyu temada da renk değişir");
  await s.ekranGoruntusu(t.cikti("ozellestirme-koyu-kutu.png"));
  await s.tema(false);
  await s.kare(4);
  await s.ekranGoruntusu(t.cikti("ozellestirme-acik-son.png"));

  t.esit(s.hatalar, [], "sayfada hata yok");
};
