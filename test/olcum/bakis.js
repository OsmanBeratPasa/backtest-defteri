"use strict";
// Görünüm denetimi (Masa, Tur 7). Takım değildir; elle çalıştırılır:
//
//   node test/kos.js test/olcum/bakis.js
//   BAKIS=hazir,acik node test/kos.js test/olcum/bakis.js     (yalnızca adı geçen sahneler)
//
// Taslağın (taslak/masa.html, taslak/cikti/) durumlarını gerçek sayfada kurar ve açık ile koyu temada
// test/cikti/bakis-<ölçü>-<tema>-<sahne>.png olarak yazar; ölçüler taslaktakiyle aynı (1366×768, 1920×1080, 960 dar).
// Sahne: 10.01.2024 04:00 UTC (4h), oturumda üç kapanmış işlem, "Talep bölgesi" kutusu, 45.000 yatay çizgi.
//   kapali      replay kapalı                    hazir       Long emri hazır (piyasa)
//   acik        Long işlem açık                  secili      açık işlem + seçili kutu (ikinci satırda ayarlar)
//   sag-kapali  sağ sütun kapalı (şeritte özet)  oynatildi   açık işlemle birkaç mum ilerlendi
//   dar         960×700, sağ sütun kapalı başlar
// Ayrıca (1366×768): renk seçici, dolgu seçici, şablon menüsü, Fibonacci ve hacim profili ayar paneli (sağ sütunda),
// Göstergeler menüsü + hacim profili, polyline, bekleyen emir, uzun strateji adı, çok olay, yardım, Tarihe git.
// Görüntülere gözle bakılır: üst üste binen, taşan, kontrastı düşük, hizasız bir şey var mı. Yalnızca "sayfada hata
// yok" sınanır; panellerin grafiğe binmediğini "masa" takımı sınar.
const { DEPO, ac, yenile, depoYaz, nokta } = require("../takimlar/_yardimci");

const S = 14400;
const SAHNE_T = Date.UTC(2024, 0, 10, 4) / 1000;   // son açık mum (açılış)
const T = (k) => SAHNE_T - k * S;
const KONUM = { parite: "BTCUSDT", zd: "4h", replay: true, saat: SAHNE_T + S };
const OTURUM = {
  baslangic: Date.UTC(2024, 0, 3, 20) / 1000,
  islemler: [
    { id: "o1", yon: "long", giris: 42960, stop: 41000, hedef: 46880, cikis: 41000, t: T(34), neden: "stop" },
    { id: "o2", yon: "long", giris: 43500, stop: 42000, hedef: 47000, cikis: 47000, t: T(22), neden: "hedef" },
    { id: "o3", yon: "short", giris: 44180, stop: 45000, hedef: 42540, cikis: 43400, t: T(10), neden: "elle" },
  ],
};
const CIZIMLER = { BTCUSDT: [
  { id: "k1", tur: "kutu", n: [{ t: T(86), p: 43650 }, { t: T(52), p: 42550 }], stil: { metin: "Talep bölgesi" } },
  { id: "y1", tur: "yatay", n: [{ t: T(60), p: 45000 }] },
] };
const DEFTER = { stratejiler: [
  { id: "s1", ad: "Kırılım sonrası geri çekilme", kart: "H-007" },
  { id: "s2", ad: "Destekten dönüş" },
  { id: "s3", ad: "Eski deneme", arsiv: true },
  { id: "s4", ad: "Çok uzun bir strateji adı: Londra açılışında likidite süpürmesinden sonra FVG dolumu" },
], islemler: [] };

module.exports = async (t) => {
  const istenen = process.env.BAKIS ? process.env.BAKIS.split(",") : null;
  const ister = (ad) => !istenen || istenen.includes(ad);
  const s = await ac(t, { [DEPO.konum]: KONUM, [DEPO.cizim]: CIZIMLER, [DEPO.oturum]: OTURUM, [DEPO.defter]: DEFTER,
    [DEPO.ayar]: { stratejiId: "s1", sagSutun: true } });
  const bos = () => s.fare("mouseMoved", 3, 3);

  // Sahneyi baştan kurar: depo yazılır, sayfa yenilenir, durum kurulur.
  async function kur({ replay = true, poz = null, olaylar = true, secili = false, sag = true, ilerle = 0, strateji = "s1" } = {}) {
    await depoYaz(s, { [DEPO.konum]: { ...KONUM, replay }, [DEPO.cizim]: CIZIMLER, [DEPO.oturum]: replay ? OTURUM : { islemler: [] },
      [DEPO.defter]: DEFTER, [DEPO.ayar]: { stratejiId: strateji, sagSutun: sag } });
    await yenile(s);
    await s.calistir((poz, olaylar) => {
      const i = durum.i, m = durum.mumlar, S = ZD[durum.zd];
      if (olaylar && durum.replay) {
        const ekle = (geri, o) => { const k = olayEkle(o); k.t = m[i - geri][0]; };
        ekle(30, { baslik: "İşlem kapandı", ayrinti: "Long, stopta; net −1,22R (brüt −1,00R); deftere yazıldı", isaret: "eksi" });
        ekle(26, { baslik: "Emir doldu", ayrinti: "Long, giriş 43.500,00 (piyasa emri)" });
        ekle(18, { baslik: "İşlem kapandı", ayrinti: "Long, hedefte; net +2,04R (brüt +2,33R); deftere yazıldı", isaret: "arti" });
        ekle(13, { baslik: "Emir doldu", ayrinti: "Short, giriş 44.180,00 (piyasa emri)" });
        ekle(8, { baslik: "İşlem kapandı", ayrinti: "Short, elle; net +0,41R (brüt +0,95R); deftere yazıldı", isaret: "arti" });
        olayListesiYaz();
      }
      if (!poz) return;
      // Taslaktaki emir: giriş son kapanış (hazır) ya da 5 mum önceki kapanış (açık); stop son 12 mumun dibinin
      // 60 altı, hedef 2R; kutu 28 mum geniş.
      const bas = poz === "acik" ? i - 5 : i, giris = m[bas][4];
      let stop = Infinity;
      for (let j = bas - 12; j <= bas; j++) stop = Math.min(stop, m[j][3]);
      stop = Math.floor(stop - 60);
      const hedef = giris + 2 * (giris - stop), t1 = m[bas][0] + S + 28 * S;
      const c = { id: "poz", tur: "long", durum: "acik", kilit: poz === "acik", emir: "piyasa", zd: durum.zd, stratejiId: "s1", girisMumu: m[bas][0],
        n: [{ t: m[bas][0] + S, p: giris }, { t: t1, p: hedef }, { t: t1, p: stop }] };
      if (poz === "acik") { c.ilkStop = stop; }
      if (poz === "bekliyor") { c.n[0].p = giris * 0.985; c.emir = "limit"; c.bekliyor = true; }
      cizimler().push(c);
      cizimKaydet();
      if (poz !== "acik") { const k = olayEkle({ baslik: "Emir hazır", ayrinti: `Long, giriş ${fiyatYaz(giris)}; sonraki mumda dolar` }); k.t = m[i][0]; }
      else { const k = olayEkle({ baslik: "Emir doldu", ayrinti: `Long, giriş ${fiyatYaz(giris)} (piyasa emri)` }); k.t = m[i - 4][0]; }
      olayListesiYaz();
      emirPaneli();
      yenidenCiz();
    }, poz, olaylar);
    if (secili) await s.calistir(() => { cizim.secili = "k1"; yenidenCiz(); });
    for (let k = 0; k < ilerle; k++) await s.tus("ArrowRight");
    // Görünüm taslaktaki gibi: son açık mumun solunda 125, sağında 32 mum.
    await s.calistir(() => gorunumuKur(durum.i - 125, durum.i + 32));
    await bos();
    await s.kare(4);
  }
  const cek = async (ad) => {
    await s.bekle(200);
    await s.kare(3);
    await s.ekranGoruntusu(t.cikti(`bakis-${ad}.png`));
  };

  const OLCULER = [[1366, 768], [1920, 1080]];
  for (const koyu of [true, false]) {
    const tema = koyu ? "koyu" : "acik";
    await s.tema(koyu);
    for (const [w, h] of OLCULER) {
      await s.boyut(w, h);
      const on = `${w}-${tema}`;
      if (ister("kapali")) { await kur({ replay: false, olaylar: false }); await cek(`${on}-kapali`); }
      if (ister("hazir")) { await kur({ poz: "hazir" }); await cek(`${on}-hazir`); }
      if (ister("acik")) { await kur({ poz: "acik" }); await cek(`${on}-acik`); }
      if (ister("secili")) { await kur({ poz: "acik", secili: true }); await cek(`${on}-secili`); }
      if (ister("sag-kapali")) { await kur({ poz: "acik", sag: false }); await cek(`${on}-sag-kapali`); }
      if (ister("oynatildi") && w === 1920) { await kur({ poz: "acik", ilerle: 6 }); await cek(`${on}-oynatildi`); }
    }
    if (ister("dar")) {
      await s.boyut(960, 700);
      await kur({ poz: "hazir", sag: null });   // tercih yok: 1000 pikselden dar ekranda sağ sütun kapalı başlar
      await cek(`960-${tema}-dar`);
    }

    // ─── Bileşenler ve menüler (1366×768) ─────────────────────────────────────
    await s.boyut(1366, 768);
    const on = `1366-${tema}`;
    if (ister("bilesen")) {
      await kur({ poz: "acik", secili: true });
      const K = (alan) => `#cizim-ayar [data-stil-alan="${alan}"]`;
      await s.ogeyeTikla(K("renk")); await bos(); await cek(`${on}-renk-secici`);
      await s.tus("Escape");
      await s.ogeyeTikla(K("dolgu")); await bos(); await cek(`${on}-dolgu-secici`);
      await s.tus("Escape");
      await s.ogeyeTikla('#cizim-ayar [data-stil="sablon"]'); await bos(); await cek(`${on}-sablon-menu`);
      await s.tus("Escape"); await s.tus("Escape");
    }
    if (ister("fib")) {
      await kur({ poz: "acik" });
      await s.calistir(() => {
        const m = durum.mumlar, i = durum.i;
        cizimler().push({ id: "f1", tur: "fib", n: [{ t: m[i - 62][0], p: 42000 }, { t: m[i - 47][0], p: 44800 }] });
        cizimKaydet(); cizim.secili = "f1"; yenidenCiz();
      });
      await bos(); await cek(`${on}-fib`);
      await s.ogeyeTikla('#cizim-ayar [data-cubuk="ayar"]'); await bos();
      await s.calistir(() => document.activeElement?.blur());
      await cek(`${on}-fib-panel`);
      await s.tus("Escape");
    }
    if (ister("hacim")) {
      await kur({ poz: null });
      await s.calistir(() => {
        const m = durum.mumlar, i = durum.i;
        cizimler().push({ id: "h1", tur: "hacim-araligi", sure: ZD[durum.zd], n: [{ t: m[i - 40][0], p: 44000 }, { t: m[i - 22][0], p: 43000 }] });
        cizimler().push({ id: "p1", tur: "polyline", kapali: true, n: [{ t: m[i - 140][0], p: 43000 }, { t: m[i - 130][0], p: 42000 }, { t: m[i - 120][0], p: 43000 }] });
        cizimKaydet(); cizim.secili = "h1"; yenidenCiz();
      });
      await bos(); await cek(`${on}-hacim-araligi`);
      await s.ogeyeTikla('#cizim-ayar [data-cubuk="ayar"]'); await bos();
      await s.calistir(() => document.activeElement?.blur());
      await cek(`${on}-hacim-panel`);
      await s.tus("Escape");
      await s.ogeyeTikla("#gostergeler"); await bos(); await cek(`${on}-gosterge-menu`);
      await s.ogeyeTikla("#hacim-profili-ac"); await s.bekle(600); await bos(); await cek(`${on}-gosterge-menu-hacim`);
      await s.tus("Escape"); await cek(`${on}-hacim-profili`);
      await s.ogeyeTikla("#gostergeler"); await s.ogeyeTikla("#hacim-profili-ac"); await s.tus("Escape");
    }
    if (ister("bekliyor")) { await kur({ poz: "bekliyor" }); await cek(`${on}-bekliyor`); }
    if (ister("uzun")) {
      await kur({ poz: null, strateji: "s4" });
      await s.calistir(() => { for (let k = 0; k < 30; k++) olayEkle({ baslik: k % 3 ? "Emir doldu" : "Uyarı", tur: k % 3 ? "olay" : "uyari", ayrinti: k % 3 ? `Long, giriş 4${k}.000,00` : "Açık işlem varken parite, zaman dilimi ya da replay başlangıcı değiştirilemez. Önce işlemi kapat ya da iptal et." }); });
      await cek(`${on}-uzun-strateji-cok-olay`);
    }
    if (ister("yardim")) {
      await kur({ poz: null });
      await s.ogeyeTikla('[popovertarget="yardim"]'); await bos(); await cek(`${on}-yardim`);
      await s.tus("Escape");
      await s.ogeyeTikla("#tarih-ac"); await bos(); await cek(`${on}-tarih`);
      await s.tus("Escape");
    }
  }
  await s.tema(false);
  await s.boyut(1400, 900);
  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 600000;
