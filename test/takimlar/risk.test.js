"use strict";

// Risk hesaplayıcı: saf hesap (riskHesapla — elle hesaplanmış örnekler + hatalı girdiler) ve
// üst çubuk düğmesi / sağ panel arayüzü (js/risk-panel.js).
const { DEPO, replayKonumu, ac, yenile, degerYaz, depoOku, gorunur, metin } = require("./_yardimci");

const PAY = 1e-9;

module.exports = async (t) => {
  // ─── 1. Saf hesap: js/hesap/risk.js (tarayıcısız) ──────────────────────────
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/hesap/risk.js");
  const riskHesapla = b.calistir("riskHesapla");
  t.esit(b.calistir(() => moduller.has("risk-hesap")), true, "risk-hesap modülü kendini kaydeder");

  // Örnek 1 (Basit Long, komisyonsuz, kaldıraçsız, hedefsiz):
  //   bakiye=10000, risk=%1 → riskTutari = 100
  //   giris=50000, stop=49000 → yon="long", fiyatMesafesi=1000, mesafeYuzde=(1000/50000)*100=2
  //   miktar = 100 / 1000 = 0.1, pozisyonDegeri = 0.1 * 50000 = 5000
  const o1 = riskHesapla({ bakiye: 10000, riskYuzde: 1, giris: 50000, stop: 49000 });
  t.esit(o1.yon, "long", "Örnek 1: yön long");
  t.yakin(o1.riskTutari, 100, PAY, "Örnek 1: risk tutarı 100");
  t.yakin(o1.fiyatMesafesi, 1000, PAY, "Örnek 1: fiyat mesafesi 1000");
  t.yakin(o1.mesafeYuzde, 2, PAY, "Örnek 1: mesafe %2");
  t.yakin(o1.miktar, 0.1, PAY, "Örnek 1: miktar 0,1");
  t.yakin(o1.pozisyonDegeri, 5000, PAY, "Örnek 1: pozisyon değeri 5000");
  t.esit(o1.komisyonTutari, 0, "Örnek 1: komisyon 0");
  t.esit([o1.gerekenTeminat, o1.rr, o1.hedefKazanc], [null, null, null], "Örnek 1: isteğe bağlı çıktılar null");

  // Örnek 2 (Hedefli Short, komisyonsuz):
  //   bakiye=5000, risk=%2 → riskTutari = 100
  //   giris=2000, stop=2100 → yon="short", fiyatMesafesi=100, mesafeYuzde=5
  //   miktar = 100 / 100 = 1, pozisyonDegeri = 2000
  //   hedef=1700 → hedefKazanc = |1700-2000| * 1 = 300, rr = 300 / 100 = 3
  const o2 = riskHesapla({ bakiye: 5000, riskYuzde: 2, giris: 2000, stop: 2100, hedef: 1700 });
  t.esit(o2.yon, "short", "Örnek 2: yön short");
  t.yakin(o2.riskTutari, 100, PAY, "Örnek 2: risk tutarı 100");
  t.yakin(o2.fiyatMesafesi, 100, PAY, "Örnek 2: fiyat mesafesi 100");
  t.yakin(o2.mesafeYuzde, 5, PAY, "Örnek 2: mesafe %5");
  t.yakin(o2.miktar, 1, PAY, "Örnek 2: miktar 1");
  t.yakin(o2.pozisyonDegeri, 2000, PAY, "Örnek 2: pozisyon değeri 2000");
  t.yakin(o2.hedefKazanc, 300, PAY, "Örnek 2: hedef kazanç 300");
  t.yakin(o2.rr, 3, PAY, "Örnek 2: rr 3");

  // Örnek 3 (Komisyonlu Long — komisyon giriş + çıkış için riske dahil):
  //   bakiye=10000, risk=%1 → riskTutari = 100
  //   giris=100, stop=90 → fiyatMesafesi = 10, c = 0.001 (%0,1 tek yön → %0,2 gidiş-dönüş)
  //   payda = 10 + 2 * 100 * 0.001 = 10.2
  //   miktar = 100 / 10.2 = 500 / 51
  //   pozisyonDegeri = (500 / 51) * 100 = 50000 / 51
  //   komisyonTutari = (50000 / 51) * 0.002 = 100 / 51
  //   Sağlama: 10 * (500/51) + (100/51) = 5100 / 51 = 100
  const o3 = riskHesapla({ bakiye: 10000, riskYuzde: 1, giris: 100, stop: 90, komisyonYuzde: 0.1 });
  t.esit(o3.yon, "long", "Örnek 3: yön long");
  t.yakin(o3.miktar, 500 / 51, PAY, "Örnek 3: komisyon dahil miktar");
  t.yakin(o3.pozisyonDegeri, 50000 / 51, PAY, "Örnek 3: pozisyon değeri");
  t.yakin(o3.komisyonTutari, 100 / 51, PAY, "Örnek 3: giriş + çıkış komisyon tutarı");
  t.yakin(o3.fiyatMesafesi * o3.miktar + o3.komisyonTutari, o3.riskTutari, PAY, "Örnek 3: mesafe×miktar + komisyon = riskTutari");

  // Örnek 4 (Kaldıraçlı Long):
  //   bakiye=2000, risk=%1.5 → riskTutari = 30
  //   giris=60000, stop=59400 → fiyatMesafesi=600, mesafeYuzde=1
  //   miktar = 30 / 600 = 0.05, pozisyonDegeri = 3000, kaldirac=10 → gerekenTeminat = 3000 / 10 = 300
  const o4 = riskHesapla({ bakiye: 2000, riskYuzde: 1.5, giris: 60000, stop: 59400, kaldirac: 10 });
  t.esit(o4.yon, "long", "Örnek 4: yön long");
  t.yakin(o4.riskTutari, 30, PAY, "Örnek 4: risk tutarı 30");
  t.yakin(o4.mesafeYuzde, 1, PAY, "Örnek 4: mesafe %1");
  t.yakin(o4.miktar, 0.05, PAY, "Örnek 4: miktar 0,05");
  t.yakin(o4.pozisyonDegeri, 3000, PAY, "Örnek 4: pozisyon değeri 3000");
  t.yakin(o4.gerekenTeminat, 300, PAY, "Örnek 4: gereken teminat 300");

  // Örnek 5 (Short: komisyon + kaldıraç + hedef hepsi birlikte):
  //   bakiye=4000, risk=%2.5 → riskTutari = 100
  //   giris=200, stop=208 → yon="short", fiyatMesafesi=8, mesafeYuzde=4
  //   komisyonYuzde=0.5 (c=0.005) → 2*giris*c = 2*200*0.005 = 2
  //   miktar = 100 / (8 + 2) = 10
  //   pozisyonDegeri = 10 * 200 = 2000
  //   komisyonTutari = 2000 * 0.01 = 20
  //   kaldirac=5 → gerekenTeminat = 2000 / 5 = 400
  //   hedef=180 → brüt kazanç = (200 - 180) * 10 = 200, net hedefKazanc = 200 - 20 = 180, rr = 180 / 100 = 1.8
  const o5 = riskHesapla({ bakiye: 4000, riskYuzde: 2.5, giris: 200, stop: 208, hedef: 180, kaldirac: 5, komisyonYuzde: 0.5 });
  t.esit(o5.yon, "short", "Örnek 5: yön short");
  t.yakin(o5.riskTutari, 100, PAY, "Örnek 5: risk tutarı 100");
  t.yakin(o5.fiyatMesafesi, 8, PAY, "Örnek 5: fiyat mesafesi 8");
  t.yakin(o5.mesafeYuzde, 4, PAY, "Örnek 5: mesafe %4");
  t.yakin(o5.miktar, 10, PAY, "Örnek 5: miktar 10");
  t.yakin(o5.pozisyonDegeri, 2000, PAY, "Örnek 5: pozisyon değeri 2000");
  t.yakin(o5.komisyonTutari, 20, PAY, "Örnek 5: komisyon tutarı 20");
  t.yakin(o5.gerekenTeminat, 400, PAY, "Örnek 5: gereken teminat 400");
  t.yakin(o5.hedefKazanc, 180, PAY, "Örnek 5: net hedef kazanç 180");
  t.yakin(o5.rr, 1.8, PAY, "Örnek 5: net rr 1,8");

  // Hatalı girdiler
  const h1 = riskHesapla({ bakiye: 1000, riskYuzde: 1, giris: 50000, stop: 50000 });
  t.dogru(typeof h1.hata === "string" && h1.hata.length > 0, "Hata 1: stop girişle aynı olamaz");

  const h2 = riskHesapla({ bakiye: 1000, riskYuzde: 1, giris: 50000, stop: 49000, hedef: 48000 });
  t.dogru(typeof h2.hata === "string" && /aynı tarafta/i.test(h2.hata), "Hata 2: long'da hedef stopla aynı tarafta");

  const h3 = riskHesapla({ bakiye: 1000, riskYuzde: 1, giris: 50000, stop: 51000, hedef: 52000 });
  t.dogru(typeof h3.hata === "string" && /aynı tarafta/i.test(h3.hata), "Hata 3: short'ta hedef stopla aynı tarafta");

  const h4 = riskHesapla({ bakiye: 0, riskYuzde: 1, giris: 50000, stop: 49000 });
  t.dogru(typeof h4.hata === "string" && h4.hata.length > 0, "Hata 4: bakiye sıfır olamaz");

  const h5 = riskHesapla({ bakiye: 1000, riskYuzde: 150, giris: 50000, stop: 49000 });
  t.dogru(typeof h5.hata === "string" && h5.hata.length > 0, "Hata 5: risk %100'den büyük olamaz");

  const h6 = riskHesapla({ bakiye: 1000, riskYuzde: 1, giris: 50000, stop: 49000, kaldirac: 0.5 });
  t.dogru(typeof h6.hata === "string" && h6.hata.length > 0, "Hata 6: kaldıraç 1'den küçük olamaz");

  // ─── 2. Arayüz: düğme, panel, canlı güncelleme, kalıcılık ──────────────────
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.ayar]: { stratejiId: "s1" } });

  const dugmeOzellik = await s.calistir(() => {
    const d = document.querySelector("#ust-araclar #risk-dugme");
    const svg = d?.querySelector("svg");
    return d ? {
      sinif: d.className,
      ipucu: d.dataset.ipucu,
      aria: d.getAttribute("aria-label"),
      viewBox: svg?.getAttribute("viewBox"),
    } : null;
  });
  t.esit(dugmeOzellik, {
    sinif: "d kare",
    ipucu: "Pozisyon / risk hesaplayıcı",
    aria: "Pozisyon / risk hesaplayıcı",
    viewBox: "0 0 20 20",
  }, "üst çubukta risk düğmesi doğru öznitelik ve 20×20 SVG ile");

  await s.ogeyeTikla("#risk-dugme");
  await s.kare(3);

  t.esit(await gorunur(s, "#sag-panel .rk-panel"), true, "düğmeye basınca hesaplayıcı sağ panelde açılır");
  t.esit(await s.calistir(() => document.querySelector("#risk-dugme").getAttribute("aria-pressed")), "true", "panel açıkken düğme basılı");

  // Giriş varsayılanı replay'de açık son mumun kapanışı (gelecek sızıntısı yok).
  const beklenenGiris = await s.calistir(() => {
    const r = gorunenDizi();
    const j = r && Number.isFinite(r.to) ? Math.max(0, Math.min(durum.i, Math.floor(r.to))) : durum.i;
    return durum.mumlar[j][4];
  });
  const okunanGiris = await s.calistir(() => sayiOku(document.querySelector('[data-rk="giris"]').value));
  t.yakin(okunanGiris, beklenenGiris, PAY, "giriş varsayılanı görünen son açık mumun kapanışı");

  // Alanlar değişince sonuç canlı güncellenir (Örnek 5 değerleri, Türkçe virgüllü girdi).
  await degerYaz(s, '[data-rk="bakiye"]', "4000");
  await degerYaz(s, '[data-rk="riskYuzde"]', "2,5");
  await degerYaz(s, '[data-rk="giris"]', "200");
  await degerYaz(s, '[data-rk="stop"]', "208");
  await degerYaz(s, '[data-rk="hedef"]', "180");
  await degerYaz(s, '[data-rk="kaldirac"]', "5");
  await degerYaz(s, '[data-rk="komisyonYuzde"]', "0,5");
  await s.kare(2);

  t.esit(await gorunur(s, "[data-rk-tablo]"), true, "geçerli girdide sonuç tablosu görünür");
  t.esit(await metin(s, '[data-rk-cikti="yon"]'), "Short", "sonuç yönü: Short");
  t.esit(await metin(s, '[data-rk-cikti="miktar"]'), "10 BTC", "sonuç miktarı: 10 BTC");
  t.esit(await metin(s, '[data-rk-cikti="pozisyonDegeri"]'), "2.000,00", "sonuç pozisyon değeri Türkçe biçimde");
  t.esit(await metin(s, '[data-rk-cikti="riskTutari"]'), "100,00", "sonuç risk tutarı Türkçe biçimde");
  t.esit(await metin(s, '[data-rk-cikti="mesafe"]'), "8,00 (%4,00)", "sonuç stop mesafesi Türkçe biçimde");
  t.esit(await metin(s, '[data-rk-cikti="komisyonTutari"]'), "20,00", "sonuç komisyon tutarı Türkçe biçimde");
  t.esit(await metin(s, '[data-rk-cikti="gerekenTeminat"]'), "400,00", "sonuç gereken teminat Türkçe biçimde");
  t.esit(await metin(s, '[data-rk-cikti="hedefKazanc"]'), "180,00", "sonuç hedef kazanç Türkçe biçimde");
  t.esit(await metin(s, '[data-rk-cikti="rr"]'), "1,80R", "sonuç R:R Türkçe biçimde");

  // Hedef stopla aynı tarafa yazılınca hata çıkar.
  await degerYaz(s, '[data-rk="hedef"]', "220");
  await s.kare(1);
  t.esit(await gorunur(s, "[data-rk-tablo]"), false, "hatalı hedefte sonuç tablosu gizlenir");
  t.dogru(/aynı tarafta/i.test(await metin(s, "[data-rk-hata]") || ""), "hatalı hedefte Türkçe hata mesajı görünür");

  // Depoda ayar.risk kaydedilmiş, diğer alanlara (stratejiId) dokunulmamış.
  const depoAyar = await depoOku(s, DEPO.ayar);
  t.esit(depoAyar.stratejiId, "s1", "backtest-replay-ayar içindeki diğer alanlara dokunulmaz");
  t.esit(depoAyar.risk, { bakiye: 4000, riskYuzde: 2.5, kaldirac: 5, komisyonYuzde: 0.5 }, "ayar.risk depoya kaydedildi");

  // Yenilemeden sonra ayarlar kalır; giriş yine son açık mum kapanışıdır.
  await yenile(s);
  await s.ogeyeTikla("#risk-dugme");
  await s.kare(3);

  const yenilenenAlanlar = await s.calistir(() => ({
    bakiye: sayiOku(document.querySelector('[data-rk="bakiye"]').value),
    riskYuzde: sayiOku(document.querySelector('[data-rk="riskYuzde"]').value),
    kaldirac: sayiOku(document.querySelector('[data-rk="kaldirac"]').value),
    komisyonYuzde: sayiOku(document.querySelector('[data-rk="komisyonYuzde"]').value),
    giris: sayiOku(document.querySelector('[data-rk="giris"]').value),
  }));
  t.esit(yenilenenAlanlar.bakiye, 4000, "yenilemede bakiye korunur");
  t.esit(yenilenenAlanlar.riskYuzde, 2.5, "yenilemede risk % korunur");
  t.esit(yenilenenAlanlar.kaldirac, 5, "yenilemede kaldıraç korunur");
  t.esit(yenilenenAlanlar.komisyonYuzde, 0.5, "yenilemede komisyon % korunur");
  t.yakin(yenilenenAlanlar.giris, beklenenGiris, PAY, "yenilemeden sonra giriş yine son açık mum kapanışı");

  // Esc paneli kapatır.
  await s.tus("Escape");
  await s.kare(2);
  t.esit(await s.calistir(() => document.querySelector("#sag-panel").children.length), 0, "Esc ile panel kapanır");
  t.esit(await s.calistir(() => document.querySelector("#risk-dugme").getAttribute("aria-pressed")), "false", "kapanınca düğme pasif");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
