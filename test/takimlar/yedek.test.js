"use strict";

// Tur 10: bütün verinin yedeği (js/yedek.js) — saf işlevler + Replay, Defter ve Günlük sayfaları.
const { DEPO, replayKonumu, depoYaz, ac, gorunur, bildirimler } = require("./_yardimci");

// Geçerli 1×1 şeffaf PNG (harici araca gerek kalmadan gerçek ikili resim testi için).
const PNG_1X1_B64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const PNG_1X1_DATA = "data:image/png;base64," + PNG_1X1_B64;

module.exports = async (t) => {
  // ─── 1. Saf kısım (tarayıcısız) ───────────────────────────────────────────
  const b = t.betik("test/takimlar/_sahte-dom.js", "js/yedek.js");

  t.esit(
    b.calistir(() => ydDosyaAdi(new Date(2026, 10, 26, 9, 5))),
    "backtest-defteri-yedek-2026-11-26-09-05.json",
    "dosya adı biçimi: backtest-defteri-yedek-yyyy-aa-gg-ss-dd.json"
  );

  const toplanan = b.calistir(() => {
    localStorage.setItem("backtest-defteri-v1", "{bozuk json");
    localStorage.setItem("backtest-replay-cizimler", JSON.stringify({ BTCUSDT: [{ id: "1" }, { id: "2" }], ETHUSDT: [{ id: "3" }] }));
    localStorage.setItem("backtest-replay-ayar", JSON.stringify({ sagSutun: true }));
    localStorage.setItem("backtest-replay-konum", JSON.stringify({ parite: "BTCUSDT" }));
    localStorage.setItem("backtest-replay-oturum", JSON.stringify({ islemler: [] }));
    localStorage.setItem("backtest-replay-cizimler-bozuk", JSON.stringify({ _ham: "x" }));
    localStorage.setItem("backtest-defter-ayar", JSON.stringify({ sekme: "islemler" }));
    localStorage.setItem("gunluk.veri", JSON.stringify({ surum: 1, islemler: [{ id: "g1" }], gunNotlari: { "2026-11-20": {} }, haftalar: {} }));
    localStorage.setItem("gunluk.ayar", JSON.stringify({ paraBirimi: "USD" }));
    localStorage.setItem("gunluk.bozuk", "[]");
    localStorage.setItem("backtest-gelecek-ozellik", "gelecek-metin");
    localStorage.setItem("gunluk.ekstra", "gunluk-ek");
    localStorage.setItem("baska-site-ayar", "alinmamali");
    return ydDepoTopla();
  });
  t.esit(Object.keys(toplanan).sort(), [
    "backtest-defter-ayar",
    "backtest-defteri-v1",
    "backtest-gelecek-ozellik",
    "backtest-replay-ayar",
    "backtest-replay-cizimler",
    "backtest-replay-cizimler-bozuk",
    "backtest-replay-konum",
    "backtest-replay-oturum",
    "gunluk.ayar",
    "gunluk.bozuk",
    "gunluk.ekstra",
    "gunluk.veri",
  ], "ydDepoTopla: bilinen tüm anahtarlar + backtest- / gunluk. önekli diğer anahtarlar alınır, ilgisizler alınmaz");
  t.esit(toplanan["backtest-defteri-v1"], "{bozuk json", "bozuk JSON metni parse edilmeden ham hâliyle alınır");
  t.esit([toplanan["backtest-gelecek-ozellik"], toplanan["gunluk.ekstra"]], ["gelecek-metin", "gunluk-ek"], "gelecekteki önekli anahtarlar korunur");

  const yedekNesne = b.calistir((d, res) => ydNesneOlustur(d, [{ id: "r1", veri: res }], new Date("2026-11-26T08:00:00.000Z")), toplanan, PNG_1X1_DATA);
  t.esit([yedekNesne.tur, yedekNesne.surum, yedekNesne.tarih], ["backtest-defteri-yedek", 1, "2026-11-26T08:00:00.000Z"], "yedek nesnesi üst alanları doğru");
  t.esit(b.calistir((n) => ydDogrula(JSON.stringify(n)).gecerli, yedekNesne), true, "geçerli yedek JSON doğrulamadan geçer");

  const redler = b.calistir(() => [
    ydDogrula("{bozuk"),
    ydDogrula("[]"),
    ydDogrula({ tur: "yanlis", surum: 1, depo: {} }),
    ydDogrula({ tur: "backtest-defteri-yedek", surum: 0, depo: {} }),
    ydDogrula({ tur: "backtest-defteri-yedek", surum: 99, depo: {} }),
    ydDogrula({ tur: "backtest-defteri-yedek", surum: 1, depo: null }),
    ydDogrula({ tur: "backtest-defteri-yedek", surum: 1, depo: { a: 123 } }),
    ydDogrula({ tur: "backtest-defteri-yedek", surum: 1, depo: {}, resimler: [{ id: "r1", veri: "gecersiz" }] }),
  ]);
  t.dogru(redler.every((r) => r.gecerli === false && typeof r.hata === "string" && r.hata.length > 5), "bozuk veya geçersiz yedeklerin hepsi Türkçe hata ile reddedilir");

  // Elle hesaplanmış özet kontrolü: 2 + 3 = 5 çizim; 4 işlem, 2 strateji; 3 + 2 + 1 = 6 günlük kaydı; 2 resim.
  const elleOzet = b.calistir((res) => ydOzet({
    tarih: "2026-11-26T08:00:00.000Z",
    depo: {
      "backtest-replay-cizimler": JSON.stringify({ BTCUSDT: [1, 2], ETHUSDT: [3, 4, 5], bozuk: "yok" }),
      "backtest-defteri-v1": JSON.stringify({ stratejiler: ["s1", "s2"], islemler: [1, 2, 3, 4] }),
      "gunluk.veri": JSON.stringify({
        surum: 1,
        islemler: [1, 2, 3],
        gunNotlari: { "2026-11-01": { metin: "a" }, "2026-11-02": { metin: "b" } },
        haftalar: { "2026-11-02": { enIyi: "x" } },
      }),
    },
    resimler: [{ id: "r1", veri: res }, { id: "r2", veri: res }],
  }), PNG_1X1_DATA);
  t.esit([elleOzet.cizim, elleOzet.islem, elleOzet.strateji, elleOzet.gunluk, elleOzet.resim, elleOzet.anahtar],
    [5, 4, 2, 6, 2, 3], "ydOzet elle hesaplanan sayılarla birebir");

  const bozukOzet = b.calistir(() => ydOzet({
    depo: { "backtest-replay-cizimler": "{", "backtest-defteri-v1": "x", "gunluk.veri": "[]" },
    resimler: [],
  }));
  t.esit([bozukOzet.cizim, bozukOzet.islem, bozukOzet.strateji, bozukOzet.gunluk, bozukOzet.resim],
    [0, 0, 0, 0, 0], "ydOzet bozuk JSON içeren depoda çökmeden 0 döner");

  const ozetMetin = b.calistir((o) => ydOzetMetni(o), elleOzet);
  t.dogru(
    ozetMetin.includes("Çizim sayısı: 5") && ozetMetin.includes("4 işlem, 2 strateji") &&
    ozetMetin.includes("Günlük kaydı: 6") && ozetMetin.includes("Resim sayısı: 2"),
    "ydOzetMetni Türkçe özette tüm sayıları gösterir"
  );

  // ─── 2. Replay sayfası: düğmeler, boş DB, dışa aktarma, geri yükleme, bozuk dosya ───
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });

  t.dogru(await gorunur(s, "#ust-araclar #yd-yedekle"), "replay: Bütün verileri yedekle düğmesi görünür");
  t.dogru(await gorunur(s, "#ust-araclar #yd-geri-yukle"), "replay: Yedeği geri yükle düğmesi görünür");
  t.esit(await s.calistir(() => {
    const a = document.querySelector("#yd-yedekle"), b = document.querySelector("#yd-geri-yukle");
    return [
      a.classList.contains("d"), a.classList.contains("kare"), a.dataset.ipucu, a.getAttribute("aria-label"),
      b.classList.contains("d"), b.classList.contains("kare"), b.dataset.ipucu, b.getAttribute("aria-label"),
    ];
  }), [
    true, true, "Bütün verileri yedekle", "Bütün verileri yedekle",
    true, true, "Yedeği geri yükle", "Yedeği geri yükle",
  ], "replay düğmeleri d kare sınıfı ve Türkçe ipucu/aria-label taşır");

  // gunluk.resimler DB yokken boş liste dönmeli ve boş DB oluşturulmamalı.
  const dbYokYedek = await s.calistir(() => ydYedekHazirla());
  t.esit(dbYokYedek.resimler, [], "veritabanı yokken resimler boş liste");
  if (await s.calistir(() => typeof indexedDB.databases === "function")) {
    const dbVarMi = await s.calistir(async () => (await indexedDB.databases()).some((d) => d.name === "gunluk.resimler"));
    t.esit(dbVarMi, false, "resim okuma olmayan IndexedDB veritabanını oluşturmaz");
  }

  // Depoya örnek veriler + bozuk kayıt + gelecek önekli anahtar + IndexedDB resim ekle.
  const ornekCizimler = {
    BTCUSDT: [
      { id: "y1", tur: "yatay", n: [{ t: 1700000000, p: 42000 }] },
      { id: "k1", tur: "kutu", n: [{ t: 1700000000, p: 43000 }, { t: 1700014400, p: 41000 }] },
    ],
  };
  const ornekDefter = {
    stratejiler: [{ id: "s1", ad: "Test Strateji" }],
    islemler: [{ id: "i1", parite: "BTCUSDT", yon: "long", giris: 100, stop: 95, cikis: 110, tarih: "2026-11-20", olusturma: 1 }],
  };
  const ornekGunluk = {
    surum: 1,
    islemler: [{ id: "gi1", parite: "BTCUSDT", yon: "long", giris: 100, stop: 95, cikis: 105, girisZamani: "2026-11-20T10:00", cikisZamani: "2026-11-20T12:00", resimler: ["resim-1"] }],
    gunNotlari: { "2026-11-20": { metin: "Not", guncelleme: 1 } },
    haftalar: {},
    etiketler: [],
  };
  await depoYaz(s, {
    [DEPO.cizim]: ornekCizimler,
    [DEPO.ayar]: { sagSutun: true, stratejiId: "s1" },
    [DEPO.defter]: ornekDefter,
    "backtest-defter-ayar": { sekme: "islemler", siralama: "yeni" },
    "gunluk.veri": ornekGunluk,
    "gunluk.ayar": { paraBirimi: "USD" },
    "gunluk.bozuk": "{bozuk-gunluk-kaydi",
    "backtest-yeni-modul": "gelecek-veri",
  });
  await s.calistir(async (b64, kucuk) => {
    const ikili = atob(b64);
    const arr = new Uint8Array(ikili.length);
    for (let k = 0; k < ikili.length; k++) arr[k] = ikili.charCodeAt(k);
    const blob = new Blob([arr], { type: "image/png" });
    const db = await new Promise((coz, reddet) => {
      const req = indexedDB.open("gunluk.resimler", 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("resimler")) req.result.createObjectStore("resimler", { keyPath: "id" }); };
      req.onsuccess = () => coz(req.result);
      req.onerror = () => reddet(req.error);
    });
    await new Promise((coz, reddet) => {
      const tx = db.transaction("resimler", "readwrite");
      tx.objectStore("resimler").put({ id: "resim-1", tur: "image/png", blob, kucuk, en: 1, boy: 1, eklenme: 1700000000000 });
      tx.oncomplete = () => coz();
      tx.onerror = () => reddet(tx.error);
    });
    db.close();
  }, PNG_1X1_B64, PNG_1X1_DATA);

  // İndirme yakalayıcısı (URL.createObjectURL + a.click)
  await s.calistir(() => {
    window.__ydIndirilenler = [];
    const eskiUrl = URL.createObjectURL.bind(URL);
    window.__ydSonBlob = [];
    URL.createObjectURL = function (blob) {
      window.__ydSonBlob.push(blob);
      return eskiUrl(blob);
    };
    HTMLAnchorElement.prototype.click = function () {
      window.__ydIndirilenler.push({ ad: this.download, href: this.href, blob: window.__ydSonBlob[window.__ydSonBlob.length - 1] });
    };
  });

  await s.ogeyeTikla("#yd-yedekle");
  await s.bekleKosul(() => window.__ydIndirilenler.length > 0, { ad: "tam yedek indirildi", sure: 10000 });
  const alinan = await s.calistir(async () => {
    const son = window.__ydIndirilenler[window.__ydIndirilenler.length - 1];
    return { ad: son.ad, metin: await son.blob.text() };
  });
  t.dogru(/^backtest-defteri-yedek-\d{4}-\d\d-\d\d-\d\d-\d\d\.json$/.test(alinan.ad), `indirilen dosya adı biçimi (${alinan.ad})`);
  const yedekObj = JSON.parse(alinan.metin);
  t.esit([yedekObj.tur, yedekObj.surum], ["backtest-defteri-yedek", 1], "indirilen JSON tür ve sürümü doğru");
  t.esit(JSON.parse(yedekObj.depo["backtest-replay-cizimler"]), ornekCizimler, "yedek çizimleri içerir");
  t.esit(yedekObj.depo["gunluk.bozuk"], "{bozuk-gunluk-kaydi", "yedek bozuk kaydı ham metin olarak içerir");
  t.esit(yedekObj.depo["backtest-yeni-modul"], "gelecek-veri", "yedek ek önekli anahtarı içerir");
  t.esit(yedekObj.resimler.length, 1, "yedekte 1 resim var");
  t.esit([yedekObj.resimler[0].id, yedekObj.resimler[0].tur, yedekObj.resimler[0].en, yedekObj.resimler[0].boy],
    ["resim-1", "image/png", 1, 1], "resim üst verisi doğru");
  t.dogru(yedekObj.resimler[0].veri.startsWith("data:image/png;base64,"), "resim base64 data: adresi olarak saklanır");

  // ─── 3. Boş bağlamda geri yükleme (onay iptali + gerçek geri yükleme + önceki yedek) ───
  const s2 = await t.sayfa("replay.html", { genislik: 1280, yukseklik: 800 });
  await s2.bekleKosul(() => typeof ydGeriYukle === "function", { ad: "boş bağlam hazır" });
  await s2.calistir(() => {
    localStorage.clear();
    localStorage.setItem("backtest-korunacak", "dokunma");
    localStorage.setItem("harici-anahtar", "harici");
    window.__ydIndirilenler = [];
    window.__ydSonBlob = [];
    const eskiUrl = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) { window.__ydSonBlob.push(blob); return eskiUrl(blob); };
    HTMLAnchorElement.prototype.click = function () {
      window.__ydIndirilenler.push({ ad: this.download, blob: window.__ydSonBlob[window.__ydSonBlob.length - 1] });
    };
  });

  // İptal senaryosu: confirm false → hiçbir şey yazılmaz, otomatik yedek de indirilmez.
  s2.diyalogCevabi(false);
  const iptalSonuc = await s2.calistir((m) => ydGeriYukle(m), alinan.metin);
  t.esit(iptalSonuc.iptal, true, "onay reddedilince iptal döner");
  t.esit(await s2.calistir(() => [localStorage.getItem("backtest-replay-cizimler"), window.__ydIndirilenler.length]),
    [null, 0], "iptal edilince depoya yazılmaz ve indirme yapılmaz");

  // Onay senaryosu: confirm true → önce mevcut veri yedeklenir, sonra yedek + resimler yazılır.
  s2.diyalogCevabi(true);
  const yukleSonuc = await s2.calistir((m) => ydGeriYukle(m), alinan.metin);
  t.esit(yukleSonuc.ok, true, "geri yükleme başarılı");
  t.dogru(s2.diyaloglar.length >= 2 && s2.diyaloglar[s2.diyaloglar.length - 1].tur === "confirm" &&
    s2.diyaloglar[s2.diyaloglar.length - 1].mesaj.includes("Çizim sayısı: 2"), "confirm özeti gösterilir");

  const otoYedek = await s2.calistir(async () => {
    const son = window.__ydIndirilenler[0];
    return son ? { ad: son.ad, veri: JSON.parse(await son.blob.text()) } : null;
  });
  t.dogru(!!otoYedek && /^backtest-defteri-yedek-/.test(otoYedek.ad), "geri yüklemeden önce mevcut verinin yedeği otomatik indirilir");
  t.esit(otoYedek.veri.depo["backtest-korunacak"], "dokunma", "otomatik yedek mevcut veriyi içerir");

  const geriDepo = await s2.calistir(() => ({
    cizim: localStorage.getItem("backtest-replay-cizimler"),
    defter: localStorage.getItem("backtest-defteri-v1"),
    gunluk: localStorage.getItem("gunluk.veri"),
    bozuk: localStorage.getItem("gunluk.bozuk"),
    yeni: localStorage.getItem("backtest-yeni-modul"),
    korunacak: localStorage.getItem("backtest-korunacak"),
    harici: localStorage.getItem("harici-anahtar"),
  }));
  t.esit([
    geriDepo.cizim,
    geriDepo.defter,
    geriDepo.gunluk,
    geriDepo.bozuk,
    geriDepo.yeni,
  ], [
    yedekObj.depo["backtest-replay-cizimler"],
    yedekObj.depo["backtest-defteri-v1"],
    yedekObj.depo["gunluk.veri"],
    "{bozuk-gunluk-kaydi",
    "gelecek-veri",
  ], "yedekteki tüm anahtarlar boş bağlama birebir geri yazıldı");
  t.esit([geriDepo.korunacak, geriDepo.harici], ["dokunma", "harici"], "yedekte olmayan mevcut anahtarlara dokunulmadı");

  // IndexedDB resim geri yükleme doğrulaması
  const geriResim = await s2.calistir(async () => {
    const db = await new Promise((coz, reddet) => {
      const req = indexedDB.open("gunluk.resimler", 1);
      req.onsuccess = () => coz(req.result);
      req.onerror = () => reddet(req.error);
    });
    try {
      const k = await new Promise((coz, reddet) => {
        const tx = db.transaction("resimler", "readonly");
        const r = tx.objectStore("resimler").get("resim-1");
        r.onsuccess = () => coz(r.result);
        r.onerror = () => reddet(r.error);
      });
      const b64 = await ydBlobDataUrl(k.blob);
      return { id: k.id, tur: k.tur, en: k.en, boy: k.boy, kucuk: k.kucuk, b64 };
    } finally {
      db.close();
    }
  });
  t.esit([geriResim.id, geriResim.tur, geriResim.en, geriResim.boy, geriResim.b64],
    ["resim-1", "image/png", 1, 1, PNG_1X1_DATA], "IndexedDB resmi aynı biçim ve içerikle geri yüklendi");

  // Bozuk dosya reddi: hata döner, bildirim çıkar, depoya dokunulmaz, indirme yapılmaz.
  const onceIndirmeSayisi = await s2.calistir(() => window.__ydIndirilenler.length);
  const bozukSonuc = await s2.calistir(() => ydGeriYukle('{"tur":"yanlis","surum":1}'));
  t.esit(bozukSonuc.ok, false, "bozuk/yanlış dosya reddedilir");
  t.dogru(typeof bozukSonuc.hata === "string" && bozukSonuc.hata.length > 0, "bozuk dosyada Türkçe hata mesajı döner");
  t.dogru((await bildirimler(s2)).some((m) => m.includes("Backtest Defteri")), "bozuk dosyada bildirim gösterilir");
  t.esit(await s2.calistir(() => [localStorage.getItem("backtest-korunacak"), window.__ydIndirilenler.length]),
    ["dokunma", onceIndirmeSayisi], "bozuk dosyada depo değişmez ve indirme yapılmaz");
  t.esit(s2.hatalar, [], "boş bağlam replay: sayfada hata yok");

  t.esit(s.hatalar, [], "replay: sayfada hata yok");

  // ─── 4. Defter (index.html) ve Günlük (gunluk.html) sayfaları ─────────────
  for (const sayfaBilgi of [
    { yol: "index.html", ad: "Defter", beklenenLinkler: [["Defter", "index.html"], ["Replay", "replay.html"], ["Günlük", "gunluk.html"]] },
    { yol: "gunluk.html", ad: "Günlük", beklenenLinkler: [["Defter", "index.html"], ["Replay", "replay.html"], ["Günlük", "gunluk.html"]] },
  ]) {
    const p = await t.sayfa(sayfaBilgi.yol, { genislik: 1366, yukseklik: 768 });
    await p.bekleKosul(() => !!document.querySelector(".m-gezinme #yd-yedekle") && typeof ydDisaAktar === "function", { ad: `${sayfaBilgi.ad} yedek hazır` });
    t.dogru(await gorunur(p, ".m-gezinme #yd-yedekle"), `${sayfaBilgi.ad}: yedekle düğmesi .m-gezinme içinde görünür`);
    t.dogru(await gorunur(p, ".m-gezinme #yd-geri-yukle"), `${sayfaBilgi.ad}: geri yükle düğmesi .m-gezinme içinde görünür`);
    const durumSayfa = await p.calistir(() => {
      const n = document.querySelector(".m-gezinme");
      const a = [...n.querySelectorAll("a")].map((x) => [x.textContent.trim(), x.getAttribute("href")]);
      const d1 = n.querySelector("#yd-yedekle"), d2 = n.querySelector("#yd-geri-yukle");
      return {
        linkler: a,
        ustYukseklik: Math.round(n.parentElement.getBoundingClientRect().height),
        d1Ipucu: d1.getAttribute("aria-label"),
        d2Ipucu: d2.getAttribute("aria-label"),
      };
    });
    t.esit(durumSayfa.linkler, sayfaBilgi.beklenenLinkler, `${sayfaBilgi.ad}: .m-gezinme bağlantıları korunur`);
    t.esit(durumSayfa.ustYukseklik, 38, `${sayfaBilgi.ad}: üst çubuk 38 px kalır`);
    t.esit([durumSayfa.d1Ipucu, durumSayfa.d2Ipucu], ["Bütün verileri yedekle", "Yedeği geri yükle"], `${sayfaBilgi.ad}: düğme etiketleri Türkçe`);

    // İndirme tetiklenebiliyor mu?
    await p.calistir(() => {
      window.__ydIndirilenler = [];
      const eskiUrl = URL.createObjectURL.bind(URL);
      window.__ydSonBlob = [];
      URL.createObjectURL = function (b) { window.__ydSonBlob.push(b); return eskiUrl(b); };
      HTMLAnchorElement.prototype.click = function () {
        window.__ydIndirilenler.push({ ad: this.download, blob: window.__ydSonBlob[window.__ydSonBlob.length - 1] });
      };
    });
    await p.ogeyeTikla("#yd-yedekle");
    await p.bekleKosul(() => window.__ydIndirilenler.length > 0, { ad: `${sayfaBilgi.ad} indirme`, sure: 10000 });
    t.dogru(await p.calistir(() => /^backtest-defteri-yedek-/.test(window.__ydIndirilenler[0].ad)), `${sayfaBilgi.ad}: yedek indirildi`);
    t.esit(p.hatalar, [], `${sayfaBilgi.ad}: sayfada hata yok`);
  }
};
