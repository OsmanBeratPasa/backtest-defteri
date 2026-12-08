"use strict";

// Paralel kanal (kanal) çizim aracı: araç kaydı, oluşturma (iki tık ve sürükle-bırak),
// kaymanın sürüklenmesi, taban ucu ve gövdeden taşıma, stil alanları, yenilemede kalıcılık,
// zaman dilimi değişince yer ve fiyat cinsinden kayma, eski/bozuk kayıt doğrulaması,
// replay'de geleceği gizleme ve silme yolları.
const {
  DEPO, SAAT, replayKonumu, ac, yenile, depoYaz, depoOku, veriBekle,
  yer, nokta, fiyat, zamanIndeksi, degerYaz, cizimListesi,
} = require("./_yardimci");

const BOZUK_ANAHTAR = "backtest-replay-cizimler-bozuk";

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);

  const liste = () => cizimListesi(s);
  const bul = async (id) => (await liste()).find((c) => c.id === id);
  const yakin = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
  const noktaEsit = (a, b) => !!a && a.t === b.t && yakin(a.p, b.p, 1e-9);
  const noktalarEsit = (a, b) => a.length === b.length && a.every((x, k) => noktaEsit(x, b[k]));
  const hal = () => s.calistir(() => ({
    arac: cizim.arac,
    secili: cizim.secili,
    yapim: !!cizim.yapim,
    surukle: !!cizim.surukle,
    imlec: document.querySelector("#grafik").style.cursor,
  }));
  const noktaYeri = async (n) => nokta(s, await zamanIndeksi(s, n.t), n.p);

  // ─── Araç kaydı, sıra ve varsayılan stil ───────────────────────────────────
  const siraBilgi = await s.calistir(() => {
    const araclar = [...document.querySelectorAll("#araclar [data-arac]")].map((b) => ({
      ad: b.dataset.arac,
      ipucu: b.dataset.ipucu,
      aria: b.getAttribute("aria-label") || b.querySelector(".arac-satir-ad")?.textContent,
      bolum: b.closest(".arac-menu") ? [b.closest(".arac-menu").id, [...b.closest(".arac-menu").children].filter((e) => e.classList.contains("arac-menu-baslik") &&
        (e.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)).pop()?.textContent] : null,
      svg: !!b.querySelector("svg"),
    }));
    const cz = masaRengi("cizim");
    const stil = cizimStili({ tur: "kanal" });
    return { araclar, cz, stil };
  });
  const kanalDugme = siraBilgi.araclar.find((x) => x.ad === "kanal");
  t.dogru(!!kanalDugme && kanalDugme.aria === "Paralel kanal" && kanalDugme.svg, "kanal satırı, adı ve simgesi var");
  t.esit(kanalDugme?.bolum, ["arac-menu-cizgiler", "Kanallar"], "kanal Çizgi araçları menüsünün Kanallar bölümünde");
  t.esit(siraBilgi.stil, {
    renk: siraBilgi.cz,
    kalinlik: 1.5,
    cizgi: "duz",
    dolgu: siraBilgi.cz,
    dolguSaydamlik: 0.1,
  }, "kanal varsayılan stili Masa --m-cizim ve düşük saydamlıklı dolgu");

  // ─── Oluşturma: iki tıkla + bağımsız %10 kayma hesabı ──────────────────────
  const beklenenVarsayilanKayma = await s.calistir(() => {
    const yuk = document.querySelector("#grafik").clientHeight - grafik.timeScale().height();
    return Math.abs(mumSerisi.coordinateToPrice(0) - mumSerisi.coordinateToPrice(yuk)) * 0.1;
  });
  await s.ogeyeTikla('#araclar [data-arac="kanal"]');
  t.esit((await hal()).arac, "kanal", "düğmeye tık kanal aracını seçer");

  const a = await yer(s, i0 - 95, 0.56);
  const b = await yer(s, i0 - 65, 0.48);
  await s.tikla(a.x, a.y);
  t.esit([(await hal()).yapim, (await liste()).length], [true, 0], "ilk tık: kanal yapım aşamasında");
  await s.tikla(b.x, b.y);

  let l = await liste();
  const K1 = l[0];
  t.dogru(l.length === 1 && K1.tur === "kanal" && noktalarEsit(K1.n, [a, b]), "iki tıkla paralel kanal oluşur");
  t.yakin(K1.kayma, beklenenVarsayilanKayma, 1e-6, "oluşturma anında kayma görünen fiyat aralığının ~%10'u olarak saklanır");
  t.esit([(await hal()).arac, (await hal()).secili], ["imlec", K1.id], "bitince imlece döner ve kanal seçili");

  const cubukBilgi = await s.calistir(() => {
    const el = document.querySelector("#cizim-ayar");
    return [
      el.querySelector("span").textContent.trim(),
      [...el.querySelectorAll("[data-stil-alan]")].map((k) => `${k.dataset.stilAlan}:${k.dataset.stilTip}`),
    ];
  });
  t.esit(cubukBilgi, ["Paralel kanal", ["renk:renk", "dolgu:dolgu", "kalinlik:kalinlik", "cizgi:cizgi"]], "seçili çizim çubuğu: Paralel kanal ve dört stil alanı");

  // ─── Oluşturma: sürükle-bırak ──────────────────────────────────────────────
  await s.ogeyeTikla('#araclar [data-arac="kanal"]');
  const a2 = await yer(s, i0 - 50, 0.62);
  const b2 = await yer(s, i0 - 30, 0.55);
  await s.surukle(a2.x, a2.y, b2.x, b2.y);
  l = await liste();
  const K2 = l[1];
  t.dogru(l.length === 2 && K2.tur === "kanal" && noktalarEsit(K2.n, [a2, b2]) && K2.kayma > 0, "sürükle-bırakla ikinci kanal oluşur");

  // ─── Tutamaklar ve kaymanın sürüklenmesi ───────────────────────────────────
  const tutamaklarK1 = await s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id);
    return tutamakKonumlari(c);
  }, K1.id);
  t.esit(tutamaklarK1.length, 3, "kanalın 3 tutamağı var (taban iki ucu + paralel orta tutamak)");
  const beklenenOrtaP = (K1.n[0].p + K1.n[1].p) / 2 + K1.kayma;
  t.yakin(tutamaklarK1[2].p, beklenenOrtaP, 1e-9, "paralel orta tutamak (p0+p1)/2 + kayma fiyatında");

  const pOrta = await nokta(s, (await zamanIndeksi(s, K1.n[0].t) + await zamanIndeksi(s, K1.n[1].t)) / 2, beklenenOrtaP);
  await s.fare("mouseMoved", pOrta.x, pOrta.y);
  t.esit((await hal()).imlec, "ns-resize", "paralel orta tutamağın üstünde dikey yeniden boyutlandırma imleci");

  // Paralel tutamağı 45 px yukarı sürükle: kayma artar, taban değişmez.
  const dpYukari = (await fiyat(s, pOrta.y - 45)) - (await fiyat(s, pOrta.y));
  await s.surukle(pOrta.x, pOrta.y, pOrta.x, pOrta.y - 45);
  let k1Sonra = await bul(K1.id);
  t.dogru(noktalarEsit(k1Sonra.n, K1.n), "paralel tutamak sürüklenince taban çizgisi değişmez");
  t.yakin(k1Sonra.kayma, K1.kayma + dpYukari, 1e-4, "paralel tutamak yukarı sürüklenince kayma dp kadar artar");
  t.yakin((await depoOku(s, DEPO.cizim)).BTCUSDT[0].kayma, k1Sonra.kayma, 1e-9, "yeni kayma tarayıcı deposuna kaydedilir");

  // Paralel tutamağı taban çizgisinin altına sürükle: kayma negatif olur, taban değişmez.
  const pOrtaYeni = await nokta(s, (await zamanIndeksi(s, k1Sonra.n[0].t) + await zamanIndeksi(s, k1Sonra.n[1].t)) / 2, (k1Sonra.n[0].p + k1Sonra.n[1].p) / 2 + k1Sonra.kayma);
  const tabanOrtaY = (await nokta(s, (await zamanIndeksi(s, k1Sonra.n[0].t) + await zamanIndeksi(s, k1Sonra.n[1].t)) / 2, (k1Sonra.n[0].p + k1Sonra.n[1].p) / 2)).y;
  const altY = tabanOrtaY + 45;
  const dpAlt = (await fiyat(s, altY)) - (await fiyat(s, pOrtaYeni.y));
  await s.surukle(pOrtaYeni.x, pOrtaYeni.y, pOrtaYeni.x, altY);
  let k1Alt = await bul(K1.id);
  t.dogru(noktalarEsit(k1Alt.n, k1Sonra.n) && k1Alt.kayma < 0, "paralel tutamak tabanın altına sürüklenince kayma negatif olur");
  t.yakin(k1Alt.kayma, k1Sonra.kayma + dpAlt, 1e-4, "negatif kayma da elle hesaplanan farkla aynı");

  // Pozitif kaymaya geri al ki gövde ve zaman dilimi testleri temiz olsun.
  const pOrtaAlt = await nokta(s, (await zamanIndeksi(s, k1Alt.n[0].t) + await zamanIndeksi(s, k1Alt.n[1].t)) / 2, (k1Alt.n[0].p + k1Alt.n[1].p) / 2 + k1Alt.kayma);
  const hedefYPos = tabanOrtaY - 55;
  const dpPos = (await fiyat(s, hedefYPos)) - (await fiyat(s, pOrtaAlt.y));
  await s.surukle(pOrtaAlt.x, pOrtaAlt.y, pOrtaAlt.x, hedefYPos);
  let k1Pos = await bul(K1.id);
  t.yakin(k1Pos.kayma, k1Alt.kayma + dpPos, 1e-4, "kayma tekrar pozitife sürüklenir");

  // Sürükleme yarıdayken bir parça hata verirse (toparlama) kayma sürükleme başındaki değerine döner.
  const bellekKanal = () => s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id);
    return { kayma: c.kayma, n: c.n.map((k) => ({ ...k })), surukle: !!cizim.surukle };
  }, K1.id);
  const pHata = await nokta(s, (await zamanIndeksi(s, k1Pos.n[0].t) + await zamanIndeksi(s, k1Pos.n[1].t)) / 2, (k1Pos.n[0].p + k1Pos.n[1].p) / 2 + k1Pos.kayma);
  await s.fare("mouseMoved", pHata.x, pHata.y);
  await s.fare("mousePressed", pHata.x, pHata.y, { button: "left", buttons: 1, clickCount: 1 });
  for (let k = 1; k <= 6; k++) await s.fare("mouseMoved", pHata.x, pHata.y - 5 * k, { button: "left", buttons: 1 });
  await s.kare(2);
  const yarida = await bellekKanal();
  t.dogru(yarida.surukle && Math.abs(yarida.kayma - k1Pos.kayma) > 1e-6, "sürükleme yarıda: kayma bellekte değişti");
  await s.calistir(() => olay.yay("hata", "deneme", new Error("deneme")));
  await s.kare(2);
  const toparlandi = await bellekKanal();
  t.esit(toparlandi.surukle, false, "hata olayında sürükleme bırakıldı");
  t.yakin(toparlandi.kayma, k1Pos.kayma, 1e-12, "hata toparlamasında kayma sürükleme başındaki değerine döner");
  t.dogru(noktalarEsit(toparlandi.n, k1Pos.n), "hata toparlamasında taban noktaları da yerinde");
  await s.fare("mouseReleased", pHata.x, pHata.y - 30, { button: "left", buttons: 0, clickCount: 1 });
  await s.kare(2);
  t.yakin((await bellekKanal()).kayma, k1Pos.kayma, 1e-12, "toparlamadan sonra bırakış kaymayı değiştirmez");

  // Taban ikinci ucunu sürükle: yalnızca n[1] değişir, n[0] ve kayma korunur.
  const u1Yeri = await noktaYeri(k1Pos.n[1]);
  const u1Hedef = await yer(s, i0 - 60, 0.44);
  await s.surukle(u1Yeri.x, u1Yeri.y, u1Hedef.x, u1Hedef.y);
  let k1Uctan = await bul(K1.id);
  t.dogru(noktalarEsit(k1Uctan.n, [k1Pos.n[0], u1Hedef]), "taban uç tutamağı yalnızca o ucu taşır");
  t.yakin(k1Uctan.kayma, k1Pos.kayma, 1e-9, "taban ucu sürüklenince kayma korunur");

  // ─── Gövdeden taşıma ───────────────────────────────────────────────────────
  const icOrtaT = (await zamanIndeksi(s, k1Uctan.n[0].t) + await zamanIndeksi(s, k1Uctan.n[1].t)) / 2;
  const icOrtaP = (k1Uctan.n[0].p + k1Uctan.n[1].p) / 2 + k1Uctan.kayma / 2;
  const icNokta = await nokta(s, icOrtaT, icOrtaP);
  await s.fare("mouseMoved", icNokta.x, icNokta.y);
  t.esit((await hal()).imlec, "move", "kanal gövdesinin üstünde dört yönlü taşıma imleci");

  const mumGen = await s.calistir(() => diziX(durum.i) - diziX(durum.i - 1));
  const dpTasima = (await fiyat(s, icNokta.y - 35)) - (await fiyat(s, icNokta.y));
  await s.surukle(icNokta.x, icNokta.y, Math.round(icNokta.x + 5 * mumGen), icNokta.y - 35);
  let k1Tasindi = await bul(K1.id);
  const ileri = (tt, adim) => s.calistir((tt, adim) => durum.mumlar[durum.mumlar.findIndex((m) => m[0] === tt) + adim][0], tt, adim);
  const beklenenTasima = [
    { t: await ileri(k1Uctan.n[0].t, 5), p: k1Uctan.n[0].p + dpTasima },
    { t: await ileri(k1Uctan.n[1].t, 5), p: k1Uctan.n[1].p + dpTasima },
  ];
  t.dogru(noktalarEsit(k1Tasindi.n, beklenenTasima), "gövdeden sürükleme bütün kanalı taşır");
  t.yakin(k1Tasindi.kayma, k1Uctan.kayma, 1e-9, "gövdeden taşınınca c.kayma korunur");

  // ─── Stil düzenleme ────────────────────────────────────────────────────────
  await s.ogeyeTikla('#cizim-ayar [data-stil-alan="renk"]');
  await s.ogeyeTikla('.bl-renk-palet [data-renk="#ff9800"]');
  await s.tus("Escape");
  await s.ogeyeTikla('#cizim-ayar [data-stil-alan="dolgu"]');
  await s.ogeyeTikla('.bl-renk-palet [data-renk="#2962ff"]');
  await degerYaz(s, ".bl-renk-saydam-kaydirici", "35");
  await s.tus("Escape");
  await s.ogeyeTikla('#cizim-ayar [data-stil-alan="kalinlik"]');
  await s.ogeyeTikla('.bl-liste-satir[data-deger="3"]');
  await s.ogeyeTikla('#cizim-ayar [data-stil-alan="cizgi"]');
  await s.ogeyeTikla('.bl-liste-satir[data-deger="kesik"]');

  const beklenenStil = { renk: "#ff9800", dolgu: "#2962ff", dolguSaydamlik: 0.35, kalinlik: 3, cizgi: "kesik" };
  let k1Stilli = await bul(K1.id);
  t.esit(k1Stilli.stil, beklenenStil, "kanal stil alanları çizime yazılır");
  t.esit((await depoOku(s, DEPO.cizim)).BTCUSDT[0].stil, beklenenStil, "kanal stili depoya yazılır");

  // ─── Yenilemede kalıcılık ──────────────────────────────────────────────────
  const oncekiListe = await liste();
  await yenile(s);
  t.esit(await liste(), oncekiListe, "yenilemeden sonra kanallar, kayma ve stil aynen kalır");
  const yeniIcNokta = await nokta(
    s,
    (await zamanIndeksi(s, k1Stilli.n[0].t) + await zamanIndeksi(s, k1Stilli.n[1].t)) / 2,
    (k1Stilli.n[0].p + k1Stilli.n[1].p) / 2 + k1Stilli.kayma / 2,
  );
  await s.tikla(yeniIcNokta.x, yeniIcNokta.y);
  t.esit((await hal()).secili, K1.id, "yenilemeden sonra kanal gövdesine tıklanınca seçilir");
  await s.tus("Escape");

  // ─── Zaman dilimi değişince yer ve kaymanın fiyat cinsinden saklandığı ──────
  const zdSec = async (zd) => {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await veriBekle(s, "BTCUSDT", zd);
    await s.calistir(() => document.activeElement.blur());
  };
  const zdKontrol = async (zd) => {
    const zK1 = await bul(K1.id);
    t.esit(zK1.n, k1Stilli.n, `${zd}: taban noktaları değişmez`);
    t.esit(zK1.kayma, k1Stilli.kayma, `${zd}: kayma fiyat farkı olarak birebir aynı kalır`);
    const j0 = await zamanIndeksi(s, zK1.n[0].t), j1 = await zamanIndeksi(s, zK1.n[1].t);
    const sonuc = await s.calistir((id, j0, j1) => {
      const c = cizim.depo.BTCUSDT.find((x) => x.id === id);
      const tur = cizim.turler.kanal;
      const x0 = diziX(j0), x1 = diziX(j1), xm = diziX((j0 + j1) / 2);
      const yTabanOrta = mumSerisi.priceToCoordinate((c.n[0].p + c.n[1].p) / 2);
      const yIcOrta = mumSerisi.priceToCoordinate((c.n[0].p + c.n[1].p + c.kayma) / 2);
      const yParalelOrta = mumSerisi.priceToCoordinate((c.n[0].p + c.n[1].p) / 2 + c.kayma);
      const tutlar = tutamakKonumlari(c);
      return {
        x0, x1, xm,
        yParalelOrta,
        tut2X: tutlar[2].x,
        tut2Y: tutlar[2].y,
        tabanIsabet: tur.isabet(c, xm, yTabanOrta),
        icIsabet: tur.isabet(c, xm, yIcOrta),
        paralelIsabet: tur.isabet(c, xm, yParalelOrta),
      };
    }, K1.id, j0, j1);
    t.esit([sonuc.tabanIsabet, sonuc.icIsabet, sonuc.paralelIsabet], ["govde", "govde", "govde"], `${zd}: taban, iç dolgu ve paralel çizgi beklenen pikselde`);
    t.dogru(Math.abs(sonuc.tut2X - sonuc.xm) <= 1 && Math.abs(sonuc.tut2Y - sonuc.yParalelOrta) <= 1, `${zd}: paralel tutamak beklenen fiyat farkı kadar yukarıda`);
  };
  await zdKontrol("4h");
  for (const zd of ["1h", "15m", "1D"]) {
    await zdSec(zd);
    await zdKontrol(zd);
  }
  await zdSec("4h");

  // ─── Eski kayıt (kayma yok) ve bozuk kayıt (dogrula) ────────────────────────
  const T = (k) => SAAT - k * 14400;
  const eskiKanal = { id: "eski1", tur: "kanal", n: [{ t: T(80), p: 44000 }, { t: T(60), p: 44800 }] };
  const bozukKanal = { id: "bozuk1", tur: "kanal", n: [{ t: T(50), p: 44000 }, { t: T(40), p: 44500 }], kayma: "bozuk" };
  await depoYaz(s, { [DEPO.cizim]: { BTCUSDT: [...oncekiListe, eskiKanal, bozukKanal] }, [BOZUK_ANAHTAR]: null });
  await yenile(s);

  const eskiSonra = await bul("eski1");
  t.dogru(!!eskiSonra && eskiSonra.kayma === undefined, "kayma alanı olmayan eski kanal kaydı geçerli sayılır");
  t.esit((await depoOku(s, BOZUK_ANAHTAR)).BTCUSDT, [bozukKanal], "bozuk kayma değeri taşıyan kanal dogrula tarafından ayrılır");
  const eskiBilgi = await s.calistir(() => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === "eski1");
    const h = tutamakKonumlari(c);
    return { sayisi: h.length, pOrta: h[2].p, tabanOrta: (c.n[0].p + c.n[1].p) / 2 };
  });
  t.dogru(eskiBilgi.sayisi === 3 && Number.isFinite(eskiBilgi.pOrta) && eskiBilgi.pOrta > eskiBilgi.tabanOrta, "eski kayıt için varsayılan kayma hesaplanır ve tutamak üretilir");

  // Eski kaydın paralel tutamağını sürükleyince kayma sayısal olarak kaydedilir.
  const eskiOrta = await nokta(s, (await zamanIndeksi(s, eskiKanal.n[0].t) + await zamanIndeksi(s, eskiKanal.n[1].t)) / 2, eskiBilgi.pOrta);
  await s.surukle(eskiOrta.x, eskiOrta.y, eskiOrta.x, eskiOrta.y - 20);
  const eskiGuncel = await bul("eski1");
  t.dogru(Number.isFinite(eskiGuncel.kayma) && eskiGuncel.kayma > (eskiBilgi.pOrta - eskiBilgi.tabanOrta), "eski kaydın paralel tutamağı sürüklenince kayma kaydedilir");

  // ─── Replay'de geleceği gizleme ────────────────────────────────────────────
  const varsayilanKaymaAyni = await s.calistir(() => {
    const onceki = cizim.turler.kanal.tutamaklar({ id: "gecici", tur: "kanal", n: [{ t: durum.mumlar[durum.i - 10][0], p: 44000 }, { t: durum.mumlar[durum.i - 5][0], p: 44200 }] })[2].p;
    const yedek = durum.mumlar.slice(durum.i + 1, durum.i + 6).map((m) => m.slice());
    for (let k = 1; k <= 5 && durum.i + k < durum.mumlar.length; k++) {
      durum.mumlar[durum.i + k][2] = 9999999;
      durum.mumlar[durum.i + k][3] = 1;
    }
    const sonraki = cizim.turler.kanal.tutamaklar({ id: "gecici", tur: "kanal", n: [{ t: durum.mumlar[durum.i - 10][0], p: 44000 }, { t: durum.mumlar[durum.i - 5][0], p: 44200 }] })[2].p;
    for (let k = 0; k < yedek.length; k++) durum.mumlar[durum.i + 1 + k] = yedek[k];
    return onceki === sonraki;
  });
  t.esit(varsayilanKaymaAyni, true, "replay'de durum.i'den sonraki mumlar varsayılan kaymayı etkilemez");

  // ─── Silme yolları ─────────────────────────────────────────────────────────
  // Delete ile K1'i sil.
  const silNokta1 = await nokta(
    s,
    (await zamanIndeksi(s, k1Stilli.n[0].t) + await zamanIndeksi(s, k1Stilli.n[1].t)) / 2,
    (k1Stilli.n[0].p + k1Stilli.n[1].p) / 2 + k1Stilli.kayma / 2,
  );
  await s.tikla(silNokta1.x, silNokta1.y);
  t.esit((await hal()).secili, K1.id, "K1 silmeden önce seçili");
  await s.tus("Delete");
  t.esit([!!(await bul(K1.id)), (await hal()).secili], [false, null], "Delete seçili kanalı siler");

  // Sağ tık ile K2'yi sil.
  const k2Guncel = await bul(K2.id);
  const silNokta2 = await nokta(
    s,
    (await zamanIndeksi(s, k2Guncel.n[0].t) + await zamanIndeksi(s, k2Guncel.n[1].t)) / 2,
    (k2Guncel.n[0].p + k2Guncel.n[1].p) / 2 + k2Guncel.kayma / 2,
  );
  await s.sagTikla(silNokta2.x, silNokta2.y);
  t.esit(!!(await bul(K2.id)), false, "sağ tık altındaki kanalı siler");
  t.esit((await depoOku(s, DEPO.cizim)).BTCUSDT.map((x) => x.id), ["eski1"], "silinen kanallar depodan da çıkar");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
