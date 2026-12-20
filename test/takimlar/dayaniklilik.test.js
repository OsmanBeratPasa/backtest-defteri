"use strict";

// Dayanıklılık: bir parça patlarsa yalnızca o parça durur. Bu takım bilerek hata üretir (sayfadaki hata listesi
// boş değildir) ve sayfanın geri kalanının çalıştığını sınar:
//  (a) ciz'i hata veren bir çizim türü → öbür çizimler çizilir, replay ilerler; çizim 3 karede kapatılır, bir kez bildirilir
//  (b) mum'da hata veren bir gösterge → açık işlem yine stopta kapanır, öbür göstergeler güncellenir
//  (c) depoda bozuk çizimler ve bozuk JSON → sayfa açılır; bozuklar silinmez, ayrı anahtara taşınır
//  (d) fare dinleyicisinde hata → grafik kaydırması açık kalır
//  (e) bir araç dosyasının <script>'i olmayan sayfa → sayfa çalışır, o araç yoktur
//  (f) bütün modüller "hazır"; bileşenlerin kısayol işareti
//  (g) görünüm penceresi eksik veya eski → kayıtlı görünümle grafik açılır
const fs = require("node:fs");
const path = require("node:path");
const { DEPO, SAAT, replayKonumu, ac, yenile, depoYaz, depoOku, hazirBekle, nokta, bildirimler, cizimListesi } = require("./_yardimci");

const BOZUK = "backtest-replay-cizimler-bozuk";
const S = 14400, T = (k) => SAAT - k * S;

module.exports = async (t) => {
  const yatay = (id, k, p) => ({ id, tur: "yatay", n: [{ t: T(k), p }] });
  const ciz = async (s, kare = 5) => { for (let k = 0; k < kare; k++) { await s.calistir(() => yenidenCiz()); await s.kare(1); } };
  const sayfaHatalari = (s, modul) => s.calistir((m) => hatalar.filter((h) => h.modul === m).map((h) => h.mesaj), modul);
  // Kütüphane seçeneği ya doğru/yanlış ya da ayrıntılı nesne olarak tutar.
  const kaydirmaAcik = (s) => s.calistir(() => {
    const o = grafik.options(), k = o.handleScroll, y = o.handleScale;
    return [typeof k === "object" ? k.pressedMouseMove : k, typeof y === "object" ? y.mouseWheel : y];
  });

  // ─── (f) Bütün modüller hazır ──────────────────────────────────────────────
  let s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [yatay("y1", 40, 45000), yatay("y2", 30, 43000)] } });
  const g = await s.kutu("#grafik");
  t.esit(await s.calistir(() => eksikModuller()), [], "eksik modül yok");
  const scriptler = await s.calistir(() => [...document.querySelectorAll("script[src]")].map((e) => [e.getAttribute("src"), e.dataset.modul ?? null, "cekirdek" in e.dataset]));
  // js/defter/veri.js defterle ortak depo okuyucusu (ortak.js gibi çekirdekten önce yüklenir, adıyla denetlenir).
  t.esit(scriptler.filter(([src, modul]) => src.startsWith("js/") && src !== "js/defter/veri.js" && !modul), [], "js/ altındaki her dosyanın data-modul'u var (defterle ortak veri.js hariç)");
  t.esit(scriptler.filter((x) => x[2]).map((x) => x[1]), ["cekirdek", "gorunum-cekirdek", "grafik", "replay", "arayuz"], "çekirdek modüller");
  const dosyaModulu = (src) => /modulHazir\("([^"]+)"\);\s*$/.exec(fs.readFileSync(path.join(t.kok, src), "utf8"))?.[1] ?? null;
  t.esit(scriptler.filter(([src]) => src.startsWith("js/") && src !== "js/defter/veri.js").filter(([src, modul]) => dosyaModulu(src) !== modul).map((x) => x[0]), [],
    "her dosyanın son satırındaki modulHazir adı data-modul ile aynı");
  t.esit(await s.calistir(() => [typeof pencere.ac, typeof acilirKutu.ac, typeof renkSecici.ac, typeof sablonMenusu.ac, typeof hacimProfili]),
    ["function", "function", "function", "function", "function"], "bileşenler ve hacim hesabı sayfada");
  t.esit(s.hatalar, [], "buraya kadar sayfada hata yok");

  // Bileşenlerin kısayol işareti: açık bir açılır kutu/pencere varken sayfanın kısayolları çalışmaz.
  let p = await nokta(s, (await s.calistir(() => durum.i)) - 20, 45000);
  await s.tikla(p.x, p.y);
  t.esit(await s.calistir(() => cizim.secili), "y1", "yatay çizgi seçildi");
  await s.calistir(() => { const el = document.createElement("div"); el.id = "isaret"; el.setAttribute("data-kisayol-kapali", ""); document.body.appendChild(el); });
  const i0 = await s.calistir(() => durum.i);
  for (const tus of ["k", "r", "ArrowRight", " ", "Delete", "Backspace", "Escape"]) await s.tus(tus);
  t.esit(await s.calistir(() => [cizim.arac, durum.secim, durum.i, !!durum.zamanlayici, cizim.secili, cizim.depo.BTCUSDT.length]), ["imlec", false, i0, false, "y1", 2],
    "işaret varken araç tuşu, R, →, Boşluk, Delete, Backspace, Esc çalışmaz");
  await s.calistir(() => document.querySelector("#isaret").remove());
  await s.tus("ArrowRight");
  await s.tus("Escape");
  t.esit(await s.calistir(() => [durum.i, cizim.secili]), [i0 + 1, null], "işaret kalkınca → ve Esc yine çalışır");

  // ─── (a) ciz'i hata veren tür ──────────────────────────────────────────────
  await s.calistir(() => {
    window.sayac = { saglam: 0, patlak: 0 };
    cizim.turEkle("patlak", { ad: "Patlak", nokta: 1, ciz() { sayac.patlak++; throw new Error("ciz patladı"); } });
    cizim.turEkle("saglam", { ad: "Sağlam", nokta: 1, ciz() { sayac.saglam++; } });
    // Patlak çizim araya konur: ondan sonra gelenler de çizilmeli.
    cizimler().splice(1, 0, { id: "px", tur: "patlak", n: [{ t: durum.mumlar[durum.i][0], p: 44000 }] });
    cizimler().push({ id: "sx", tur: "saglam", n: [{ t: durum.mumlar[durum.i][0], p: 44000 }] });
    cizimKaydet();
  });
  await ciz(s, 6);
  const a = await s.calistir(() => ({ ...sayac, kapali: cizimKapali.has("px"), depoda: cizim.depo.BTCUSDT.find((c) => c.id === "px") }));
  t.esit(a.patlak, 3, "hata veren çizim art arda 3 karede denenir, sonra o oturumda çizilmez");
  t.dogru(a.saglam >= 6, `öbür çizimler her karede çizilir (${a.saglam})`);
  t.esit([a.kapali, a.depoda], [true, { id: "px", tur: "patlak", n: a.depoda.n }], "kapatma yalnızca bellekte: çizim depoda işaretsiz duruyor");
  t.esit((await depoOku(s, DEPO.cizim)).BTCUSDT.map((c) => c.id), ["y1", "px", "y2", "sx"], "tarayıcı deposunda da duruyor");
  t.esit((await sayfaHatalari(s, "patlak")).length, 1, "hata bir kez bildirilir");
  t.dogru((await bildirimler(s)).some((b) => b.includes('"patlak" hata verdi')), "kullanıcı kısa bir bildirim görür");
  p = await nokta(s, i0 - 10, 43000);
  await s.tikla(p.x, p.y);
  t.esit(await s.calistir(() => cizim.secili), "y2", "patlak çizimden sonra öbür çizim yine seçilebiliyor");
  await s.tus("Escape");
  await s.tus("ArrowRight");
  t.esit(await s.calistir(() => [durum.i, durum.bitis]), [i0 + 2, i0 + 2], "replay ilerliyor");
  // Araç çubuğu kayıttan: sahte türlerin düğmesi geldi.
  t.esit(await s.calistir(() => ["patlak", "saglam"].map((ad) => !!document.querySelector(`#araclar [data-arac="${ad}"]`))), [true, true], "kaydolan türün araç düğmesi kendiliğinden gelir");

  // isabet, tutamaklar, eksen, olcek hata verirse: çizim yine çizilir, sayfa çalışır, sonunda kapatılır.
  await s.calistir(() => {
    window.sayac2 = 0;
    const patla = () => { throw new Error("yan işlev patladı"); };
    cizim.turEkle("yanpatlak", { ad: "Yan patlak", nokta: 1, ciz() { sayac2++; }, isabet: patla, tutamaklar: patla, eksen: patla, olcek: patla });
    cizimler().push({ id: "yp", tur: "yanpatlak", n: [{ t: durum.mumlar[durum.i][0], p: 44000 }] });
  });
  for (let k = 0; k < 6; k++) { await s.fare("mouseMoved", g.x + 200 + 10 * k, g.y + 200); await s.kare(1); }
  await ciz(s, 3);
  t.dogru(await s.calistir(() => cizimKapali.has("yp")), "isabet/eksen/olcek'i hata veren çizim de kapatılır");
  t.dogru(await s.calistir(() => mumSerisi.priceToCoordinate(44000) != null && sayac.saglam > 9), "grafik ve öbür çizimler çalışıyor");
  t.esit(await kaydirmaAcik(s), [true, true], "grafik kaydırması açık");
  await s.calistir(() => { cizim.depo.BTCUSDT = cizim.depo.BTCUSDT.filter((c) => !["px", "sx", "yp"].includes(c.id)); cizimKaydet(); });

  // ─── (d) Fare dinleyicisinde hata ──────────────────────────────────────────
  await s.calistir(() => {
    cizim.turEkle("baslatpatlak", { ad: "Başlat patlak", nokta: 2, ciz() {}, baslat() { throw new Error("baslat patladı"); } });
    cizim.turEkle("suruklepatlak", { ad: "Sürükle patlak", nokta: 1, ciz() {}, isabet: () => "govde", surukleSonrasi() { throw new Error("sürükleme patladı"); } });
  });
  await s.ogeyeTikla('#araclar [data-arac="baslatpatlak"]');
  t.esit([await s.calistir(() => cizim.arac), await kaydirmaAcik(s)], ["baslatpatlak", [false, false]], "araç seçiliyken grafik kaydırması kapalı (çizim için)");
  await s.tikla(g.x + 300, g.y + 300);
  t.esit((await sayfaHatalari(s, "fare")).length, 1, "fare dinleyicisindeki hata yakalandı");
  t.esit([await s.calistir(() => [cizim.arac, cizim.yapim, cizim.surukle, document.querySelector("#grafik").style.cursor]), await kaydirmaAcik(s)],
    [["imlec", null, null, ""], [true, true]], "hatadan sonra araç imlece döner, grafik kaydırması açık, imleç sıfırlanır");
  // Kaydırma boş bir yerden denenir: yatay çizgilerin (y1, y2) üstünden tutulursa grafik değil çizgi taşınırdı.
  const bosY = await s.calistir(() => {
    const cizgiler = cizimler().filter((c) => c.tur === "yatay").map((c) => mumSerisi.priceToCoordinate(c.n[0].p));
    return [300, 340, 260, 380, 220].find((y) => cizgiler.every((v) => v == null || Math.abs(v - y) > 20));
  });
  let once = await s.calistir(() => gorunenDizi());
  await s.surukle(g.x + 500, g.y + bosY, g.x + 300, g.y + bosY);
  await s.kare(3);
  let sonra = await s.calistir(() => gorunenDizi());
  t.dogru(sonra.from > once.from + 5, `hatadan sonra grafik fareyle kaydırılabiliyor (${once.from.toFixed(1)} → ${sonra.from.toFixed(1)})`);

  // Sürüklerken hata: yarım sürükleme bırakılır, çizim sürükleme başındaki yerine döner.
  const n0 = await s.calistir(() => {
    const c = { id: "sp", tur: "suruklepatlak", n: [{ t: durum.mumlar[durum.i - 5][0], p: 44000 }] };
    cizimler().push(c); cizimKaydet(); yenidenCiz();
    return c.n;
  });
  await s.surukle(g.x + 400, g.y + 250, g.x + 460, g.y + 330, { adim: 8 });
  await s.kare(2);
  t.esit([await s.calistir(() => [cizim.surukle, cizim.arac, cizimKapali.has("sp"), cizim.depo.BTCUSDT.find((c) => c.id === "sp").n]), await kaydirmaAcik(s)],
    [[null, "imlec", true, n0], [true, true]], "sürüklerken hata: sürükleme bırakılır, çizim yerine döner, grafik kilitli kalmaz");
  once = await s.calistir(() => gorunenDizi());
  await s.surukle(g.x + 300, g.y + bosY, g.x + 500, g.y + bosY);
  await s.kare(3);
  sonra = await s.calistir(() => gorunenDizi());
  t.dogru(sonra.from < once.from - 5, "sürükleme hatasından sonra da grafik kaydırılabiliyor");
  await s.calistir(() => { cizim.depo.BTCUSDT = cizim.depo.BTCUSDT.filter((c) => c.id !== "sp"); cizimKaydet(); });
  await s.kapat();

  // ─── (b) mum'da hata veren gösterge ────────────────────────────────────────
  // Açık bir long: stop bir sonraki mumun düşüğünün çok üstünde, yani ilk yeni mumda stopa değer.
  const POZ = { id: "poz", tur: "long", durum: "acik", kilit: true, zd: "4h", stratejiId: "", girisMumu: T(1),
    n: [{ t: T(0), p: 90000 }, { t: T(-12), p: 120000 }, { t: T(-12), p: 70000 }] };
  s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [POZ] }, [DEPO.defter]: { stratejiler: [], islemler: [] }, [DEPO.oturum]: { islemler: [] } });
  await s.calistir(() => {
    window.gSayac = { kur: 0, mum: 0 };
    gosterge.ekle({ kimlik: "patlakg", ad: "Patlak gösterge", sira: 5, varsayilanAcik: true,
      kur() { gSayac.kur++; }, mum() { gSayac.mum++; throw new Error("mum patladı"); },
      menu(kap) { kap.innerHTML = gosterge.anahtar("patlakg", "#000000", "Patlak gösterge"); } });
  });
  t.esit(await s.calistir(() => [gSayac.kur, !!document.querySelector("#patlakg-ac"), document.querySelector("#patlakg-ac").checked, (() => { const l = [...document.querySelectorAll("#gp-liste [data-gosterge]")].map((e) => e.dataset.gosterge); return l.indexOf("vwap") - l.indexOf("patlakg"); })()]),
    [1, true, true, 1], "kaydolan gösterge kurulur, pencerede türünün içinde sırasına göre yerini alır (VWAP'tan önce)");
  const j0 = await s.calistir(() => durum.i);
  await s.tus("ArrowRight");
  await s.kare(2);
  const b = await s.calistir(() => {
    const c = cizim.depo.BTCUSDT[0], m = durum.mumlar[durum.i];
    return { i: durum.i, mum: gSayac.mum, durum: c.durum, neden: c.neden, cikis: c.cikis, acilis: m[1], zaman: m[0],
      vwap: vwapSerisi.data().at(-1).time, rvwap: rvwapSerisi.data().at(-1).time };
  });
  t.esit([b.i, b.mum], [j0 + 1, 1], "mum ilerledi, hata veren gösterge çağrıldı");
  t.esit([b.durum, b.neden, b.cikis], ["kapali", "stop", b.acilis], "gösterge patlasa da açık işlem stopta kapanır (boşlukla: açılıştan)");
  t.esit((await depoOku(s, DEPO.defter)).islemler.length, 1, "kapanan işlem deftere yazıldı");
  t.esit([b.vwap, b.rvwap], [b.zaman, b.zaman], "öbür göstergeler o mumda güncellendi");
  t.esit((await sayfaHatalari(s, "patlakg")).length, 1, "göstergenin hatası onun adına bildirildi");
  await s.tus("ArrowRight");
  t.esit(await s.calistir(() => durum.i), j0 + 2, "replay ilerlemeye devam ediyor");
  // kur'da hata veren gösterge de öbürlerini durdurmaz (zaman dilimi değişince hepsi baştan kurulur).
  await s.calistir(() => gosterge.ekle({ kimlik: "patlakkur", ad: "Kur patlak", sira: 1, varsayilanAcik: true, kur() { throw new Error("kur patladı"); } }));
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await s.bekleKosul(() => durum.zd === "1h" && !!durum.mumlar && window.VERI?.BTCUSDT_1h === durum.mumlar, { ad: "1h", sure: 20000 });
  await s.kare(3);
  t.esit(await s.calistir(() => [vwapSerisi.data().length, rvwapSerisi.data().length].map((n) => n === durum.bitis - durum.ofset + 1)), [true, true],
    "kur'da patlayan göstergeden sonra VWAP ve RVWAP yeni zaman diliminde kuruldu");
  await s.kapat();

  // ─── (c) Bozuk depo ────────────────────────────────────────────────────────
  const bozuklar = [
    { id: "b1", tur: "yok-boyle-tur", n: [{ t: T(10), p: 44000 }] },
    { id: "b2", tur: "kutu", n: [{ t: null, p: 44000 }, { t: T(5), p: 45000 }] },
    { id: "b3", tur: "kutu", n: [{ t: T(9), p: "kırk bin" }, { t: T(5), p: 45000 }] },
    { id: "b4", tur: "yatay", n: "nokta değil" },
    { id: "b5", tur: "kutu", n: [{ t: T(9), p: 44000 }] },
    { id: "b6", tur: "long", durum: "acik", n: [{ t: T(9), p: 44000 }, { t: T(5), p: 45000 }] },
    { tur: "yatay", n: [{ t: T(9), p: 44000 }] },
    null, 7, "çizim",
  ];
  s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [yatay("y1", 40, 45000), ...bozuklar, yatay("y2", 30, 43000)], ETHUSDT: "liste değil" } });
  t.esit((await cizimListesi(s)).map((c) => c.id), ["y1", "y2"], "bozuk çizimlerle sayfa açılır; geçerli çizimler yerinde");
  t.esit(await depoOku(s, BOZUK), { BTCUSDT: bozuklar, ETHUSDT: ["liste değil"] }, "ayıklanan çizimler silinmez, ayrı anahtara taşınır");
  t.esit(await depoOku(s, DEPO.cizim), { BTCUSDT: [yatay("y1", 40, 45000), yatay("y2", 30, 43000)] }, "çizim deposunda yalnızca geçerliler kalır");
  t.dogru((await bildirimler(s)).some((x) => x.includes("çizim okunamadı")), "kullanıcıya bildirilir");
  await ciz(s, 3);
  await s.tus("ArrowRight");
  t.esit(s.hatalar, [], "bozuk çizimler sayfada hata üretmedi");
  // Ayıklanmış ama geçerli hâle gelmiş çizim (ör. aracı o açılışta yüklenememişti) sonraki açılışta geri alınır.
  await depoYaz(s, { [BOZUK]: { BTCUSDT: [bozuklar[0], yatay("y3", 20, 44000)] } });
  await yenile(s);
  t.esit([(await cizimListesi(s)).map((c) => c.id), await depoOku(s, BOZUK)], [["y1", "y2", "y3"], { BTCUSDT: [bozuklar[0]] }], "geçerli olan geri alınır, bozuk olan yerinde kalır");
  await s.kapat();

  // Bozuk JSON: beş anahtarın hepsi.
  s = await t.sayfa("replay.html");
  await depoYaz(s, { [DEPO.cizim]: "{bozuk json", [DEPO.ayar]: "[1, 2", [DEPO.konum]: "yok", [DEPO.oturum]: "{", [DEPO.defter]: "<html>", [BOZUK]: null });
  await s.yenile();
  await hazirBekle(s);
  t.esit(await s.calistir(() => [durum.mumlar.length > 1000, durum.replay, Object.values(cizim.depo).flat().length, eksikModuller().length]), [true, false, 0, 0], "bozuk JSON'la sayfa açılır (varsayılanlarla)");
  t.esit(await depoOku(s, BOZUK), { _ham: ["{bozuk json"] }, "okunamayan çizim kaydı ham hâliyle saklanır");
  t.esit(await s.calistir(() => [gosterge.acik("vwap"), gosterge.acik("rvwap"), vwapSerisi.data().length > 0]), [true, true, true], "ayar okunamayınca göstergeler varsayılanla (açık) gelir");
  const g2 = await s.kutu("#grafik");
  await s.tus("y");
  await s.tikla(g2.x + 300, g2.y + 300);
  t.esit((await depoOku(s, DEPO.cizim)).BTCUSDT.length, 1, "bozuk depodan sonra yeni çizim kaydedilir");
  // Ayarın içi bozuk türde: stil ve gösterge bölümleri nesne değil.
  await depoYaz(s, { [DEPO.ayar]: { gosterge: "x", stil: 5, sablon: [1], fib: "y", capa: 3, rvwapPencere: {} } });
  await yenile(s);
  await ciz(s, 2);
  t.esit(await s.calistir(() => [durum.mumlar.length > 1000, gosterge.acik("vwap"), sablonlar("kutu"), cizimStili({ tur: "kutu" }).renk === masaRengi("cizim"), fibSeviyeleri().length]), [true, true, [], true, 7],
    "içi bozuk ayarla sayfa açılır, varsayılanlar geçerli");
  t.esit(s.hatalar, [], "bozuk depolar sayfada hata üretmedi");
  await s.kapat();

  // ─── (e) Bir aracın <script>'i yok ─────────────────────────────────────────
  // Sayfanın kopyası test/cikti/ altına yazılır (<base> ile yollar proje köküne bakar).
  const html = fs.readFileSync(path.join(t.kok, "replay.html"), "utf8").replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="../../">');
  const fibSatiri = '<script src="js/cizim/araclar/fib.js" data-modul="fib"></script>';
  t.dogru(html.includes(fibSatiri) && html.includes("<base"), "sayfa kopyası hazırlanabildi");
  const kopya = (ad, icerik) => { fs.writeFileSync(t.cikti(ad), icerik); return `test/cikti/${ad}`; };
  const FIB = { id: "f1", tur: "fib", n: [{ t: T(60), p: 42000 }, { t: T(45), p: 44800 }] };
  const ESKI_FIB = { seviyeler: [{ d: 0, renk: "#787b86", acik: true }, { d: 1, renk: "#787b86", acik: true }], fiyat: true, dolgu: false, uzat: false, ters: false };

  s = await t.sayfa(kopya("replay-fibsiz.html", html.replace(fibSatiri, "")));
  await depoYaz(s, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [yatay("y1", 40, 45000), FIB] }, [DEPO.ayar]: { fib: ESKI_FIB }, [BOZUK]: null });
  await s.yenile();
  await hazirBekle(s);
  t.esit(await s.calistir(() => [typeof cizim.turler.fib, !!document.querySelector('#araclar [data-arac="fib"]'), [...new Set([...document.querySelectorAll("#araclar [data-arac]")].map((e) => e.dataset.arac))],
      [...document.querySelectorAll("#kisayollar kbd")].map((e) => e.textContent).includes("F"), eksikModuller()]),
    ["undefined", false, ["imlec", "silgi", "trend", "isin", "bilgi", "uzatilmis", "trend-acisi", "yatay", "yatay-isin", "dikey", "arti", "kanal", "regresyon",
      "dirgen", "schiff", "schiff-degis", "ic-dirgen", "gann-yelpaze", "gann-kutu", "fib-zaman", "fib-kanal", "fib-yelpaze", "fib-yay", "fib-daire", "fib-kama", "fib-trend-zaman", "xabcd", "abcd", "bas-omuz", "ucgen-desen", "cypher", "uc-surus", "elliott-itki", "elliott-duzeltme", "elliott-ucgen", "elliott-wxy", "elliott-wxyxz", "dongu-cizgileri", "sinus-cizgisi", "olcum", "fiyat-araligi", "tarih-araligi", "avwap", "hacim-araligi",
      "tpo-araligi", "kutu", "elips", "ucgen", "polyline", "dondurulmus-dikdortgen", "daire", "yay", "egri", "cift-egri", "firca", "vurgulayici", "ok-firca", "ok", "ok-yukari", "ok-asagi", "metin", "fiyat-etiketi", "bayrak", "balon", "not", "fiyat-notu", "tabela", "simge", "long", "short"], false, []],
    "Fibonacci dosyası olmayınca araç, düğmesi ve kısayolu yok; öbür araçlar yerinde (Fibonacci kategorisinde zaman bölgeleri kalır)");
  await s.tus("f");
  t.esit(await s.calistir(() => cizim.arac), "imlec", "olmayan aracın kısayolu bir şey yapmaz");
  const e0 = await s.calistir(() => durum.i);
  await s.tus("ArrowRight");
  await s.tus("k");
  const g3 = await s.kutu("#grafik");
  await s.surukle(g3.x + 300, g3.y + 300, g3.x + 400, g3.y + 380);
  t.esit(await s.calistir(() => [durum.i, cizim.depo.BTCUSDT.map((c) => c.tur)]), [e0 + 1, ["yatay", "kutu"]], "sayfa çalışıyor: mum ilerler, kutu çizilir");
  t.esit(await depoOku(s, BOZUK), { BTCUSDT: [FIB] }, "aracı olmayan çizim ayrılır (silinmez)");
  t.esit((await depoOku(s, DEPO.ayar)).fib, ESKI_FIB, "aracı olmayan eski Fibonacci ayarı dokunulmadan duruyor");
  t.esit(s.hatalar, [], "eksik araç sayfada hata üretmedi");
  await s.kapat();
  // Aynı depoyla gerçek sayfa: Fibonacci çizimi geri gelir.
  s = await t.sayfa("replay.html");
  await hazirBekle(s);
  t.esit([(await cizimListesi(s)).map((c) => c.tur), await depoOku(s, BOZUK)], [["yatay", "kutu", "fib"], null], "araç geri gelince çizimi de geri gelir");
  t.esit(await s.calistir(() => JSON.parse(JSON.stringify(fibAyar()))), ESKI_FIB, "eski Fibonacci ayarı da yeni yerine taşınmış");
  await s.kapat();

  // Dosyası bulunamayan araç (script etiketi var, dosya yok): eksik sayılır, tek bildirim, sayfa çalışır.
  s = await t.sayfa(kopya("replay-fib-yok.html", html.replace("js/cizim/araclar/fib.js", "js/cizim/araclar/boyle-dosya-yok.js")));
  await hazirBekle(s);
  t.esit(await s.calistir(() => [eksikModuller().map((e) => [e.ad, e.cekirdek]), durum.mumlar.length > 1000, document.querySelector("#grafik-mesaj").hidden]),
    [[["fib", false]], true, true], "dosyası bulunamayan araç eksik modül sayılır; sayfa açılır");
  t.dogru((await bildirimler(s)).some((x) => x.includes("Yüklenemeyen parçalar: fib")), "eksik modül bir bildirimle söylenir");
  await s.kapat();

  // ─── (g) Görünüm arayüzü eksik veya eski ───────────────────────────────────
  const gorunumSatiri = '<script src="js/grafik-ayar.js" data-modul="grafik-ayar"></script>';
  t.dogru(html.includes(gorunumSatiri), "görünüm arayüzünün betik satırı bulundu");
  // 91f2902'deki ortak kapsam adları ve eski renk okuma yolu.
  const eskiGorunum = `<script data-modul="grafik-ayar">
    "use strict";
    const GA_ALANLAR = ["zemin", "izgara", "yukari", "asagi"];
    let gaPencere = null;
    function gaOzelYaz() { temaUygula(); }
    function grafikAyarAc() { gaPencere = GA_ALANLAR.map((alan) => grafikRenkOzel()[alan] ?? null); }
    olay.dinle("bosSagTik", grafikAyarAc, "grafik-ayar");
    modulHazir("grafik-ayar");
  </script>`;
  for (const [ad, betik] of [["gorunum-arayuzsuz", ""], ["gorunum-eski-arayuz", eskiGorunum]]) {
    s = await t.sayfa(kopya(ad + ".html", html.replace(gorunumSatiri, betik)));
    await depoYaz(s, {
      [DEPO.konum]: replayKonumu(),
      [DEPO.ayar]: { gorunum: { tema: "dark", ortak: { tur: "heikin" }, dark: { zemin: "#152637" } } },
    });
    await s.yenile();
    await hazirBekle(s);
    t.esit(await s.calistir(() => {
      const son = mumSerisi.data().at(-1);
      return [!!document.querySelector("#grafik canvas"), son?.time === durum.mumlar[durum.i][0],
        Number.isFinite(mumSerisi.priceToCoordinate(son?.close)), grafikGoruntuSerisi?.data().at(-1)?.time === son?.time,
        grafik.options().layout.background.color, !!document.querySelector("#gorunum-dugme"),
        typeof grafikAyarAc, eksikModuller()];
    }), [true, true, true, true, "#152637", false, betik ? "function" : "undefined", []],
    ad + ": gerçek mumlar ve kayıtlı HA görünümü çizilir, güncel dişli yoktur");
    t.esit(s.hatalar, [], ad + ": sayfada hata yok");
    await s.kapat();
  }

  // Çekirdek dosya yok: sayfa çalışamaz, grafiğin yerinde açık bir mesaj çıkar.
  s = await t.sayfa(kopya("replay-grafik-yok.html", html.replace("js/grafik.js", "js/boyle-dosya-yok.js")));
  await s.bekle(800);
  const mesaj = await s.calistir(() => { const m = document.querySelector("#grafik-mesaj"); return [m.hidden, m.textContent]; });
  t.dogru(mesaj[0] === false && mesaj[1].includes("js/boyle-dosya-yok.js") && mesaj[1].includes("Sayfa açılamadı"), `çekirdek dosya eksikse açık mesaj (${mesaj[1].slice(0, 80)}…)`);
};
