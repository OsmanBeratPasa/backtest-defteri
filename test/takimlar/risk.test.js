"use strict";

// Risk hesaplayıcı: saf hesap (riskHesapla — elle hesaplanmış örnekler, Defter'in R tanımıyla aynılık, uyarılar,
// hatalı girdiler) ve sağ sütundaki bölüm (js/risk-panel.js): üst çubuk düğmesi, simge şeridi, canlı güncelleme,
// replay sürerken açık kalma (kısayollar, grafiğe tık), son fiyatı izleme, kalıcılık.
const { DEPO, replayKonumu, ac, yenile, degerYaz, depoOku, gorunur, metin } = require("./_yardimci");

const PAY = 1e-9;

module.exports = async (t) => {
  // ─── 1. Saf hesap: js/hesap/risk.js (tarayıcısız) ──────────────────────────
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/hesap/risk.js");
  const riskHesapla = b.calistir("riskHesapla");
  const hesapla = b.calistir("hesapla");
  t.esit(b.calistir(() => moduller.has("risk-hesap")), true, "risk-hesap modülü kendini kaydeder");
  // Varsayılan komisyon projenin maliyet modelinden: MALIYET = %1 gidiş-dönüş → %0,5 tek yön.
  t.esit(b.calistir(() => [MALIYET, RISK_KOMISYON_VARSAYILAN]), [0.01, 0.5], "varsayılan tek yön komisyon = ortak.js MALIYET'in yarısı (%0,5)");

  // Örnek 1 (Basit Long, komisyonsuz, kaldıraçsız, hedefsiz):
  //   bakiye=10000, risk=%1 → riskTutari = 100
  //   giris=50000, stop=49000 → yon="long", fiyatMesafesi=1000, mesafeYuzde=(1000/50000)*100=2
  //   miktar = 100 / 1000 = 0.1, pozisyonDegeri = 0.1 * 50000 = 5000 (≤ bakiye: uyarı yok)
  const o1 = riskHesapla({ bakiye: 10000, riskYuzde: 1, giris: 50000, stop: 49000 });
  t.esit(o1.yon, "long", "Örnek 1: yön long");
  t.yakin(o1.riskTutari, 100, PAY, "Örnek 1: risk tutarı 100");
  t.yakin(o1.fiyatMesafesi, 1000, PAY, "Örnek 1: fiyat mesafesi 1000");
  t.yakin(o1.mesafeYuzde, 2, PAY, "Örnek 1: mesafe %2");
  t.yakin(o1.miktar, 0.1, PAY, "Örnek 1: miktar 0,1");
  t.yakin(o1.pozisyonDegeri, 5000, PAY, "Örnek 1: pozisyon değeri 5000");
  t.esit([o1.komisyonTutari, o1.maliyetR], [0, 0], "Örnek 1: komisyon ve maliyet 0");
  t.esit([o1.gerekenTeminat, o1.rr, o1.netRR, o1.hedefKazanc, o1.uyari], [null, null, null, null, null], "Örnek 1: isteğe bağlı çıktılar ve uyarı null");

  // Örnek 2 (Hedefli Short, komisyonsuz):
  //   bakiye=5000, risk=%2 → riskTutari = 100
  //   giris=2000, stop=2100 → yon="short", fiyatMesafesi=100, mesafeYuzde=5
  //   miktar = 100 / 100 = 1, pozisyonDegeri = 2000
  //   hedef=1700 → hedefKazanc = |1700-2000| * 1 = 300, rr = 300 / 100 = 3, maliyetR = 0, netRR = 3
  const o2 = riskHesapla({ bakiye: 5000, riskYuzde: 2, giris: 2000, stop: 2100, hedef: 1700 });
  t.esit(o2.yon, "short", "Örnek 2: yön short");
  t.yakin(o2.riskTutari, 100, PAY, "Örnek 2: risk tutarı 100");
  t.yakin(o2.fiyatMesafesi, 100, PAY, "Örnek 2: fiyat mesafesi 100");
  t.yakin(o2.mesafeYuzde, 5, PAY, "Örnek 2: mesafe %5");
  t.yakin(o2.miktar, 1, PAY, "Örnek 2: miktar 1");
  t.yakin(o2.pozisyonDegeri, 2000, PAY, "Örnek 2: pozisyon değeri 2000");
  t.yakin(o2.hedefKazanc, 300, PAY, "Örnek 2: hedef kazanç 300");
  t.yakin(o2.rr, 3, PAY, "Örnek 2: rr 3");
  t.yakin(o2.netRR, 3, PAY, "Örnek 2: komisyonsuz net rr = rr = 3");

  // Örnek 3 (Komisyonlu Long — çıkış komisyonu stop fiyatından):
  //   bakiye=10000, risk=%1 → riskTutari = 100
  //   giris=100, stop=90 → fiyatMesafesi = 10, c = 0.001 (%0,1 tek yön)
  //   payda = 10 + 0.001 * (100 + 90) = 10.19
  //   miktar = 100 / 10.19 = 10000 / 1019
  //   pozisyonDegeri = (10000 / 1019) * 100 = 1000000 / 1019
  //   komisyonTutari = (10000 / 1019) * 0.19 = 1900 / 1019
  //   Sağlama: 10 * (10000/1019) + 1900/1019 = 101900 / 1019 = 100
  //   maliyetR = 2 * 0.001 * 100 / 10 = 0.02
  const o3 = riskHesapla({ bakiye: 10000, riskYuzde: 1, giris: 100, stop: 90, komisyonYuzde: 0.1 });
  t.esit(o3.yon, "long", "Örnek 3: yön long");
  t.yakin(o3.miktar, 10000 / 1019, PAY, "Örnek 3: komisyon dahil miktar (çıkış komisyonu stop fiyatından)");
  t.yakin(o3.pozisyonDegeri, 1000000 / 1019, PAY, "Örnek 3: pozisyon değeri");
  t.yakin(o3.komisyonTutari, 1900 / 1019, PAY, "Örnek 3: stopta giriş + çıkış komisyon tutarı");
  t.yakin(o3.fiyatMesafesi * o3.miktar + o3.komisyonTutari, o3.riskTutari, PAY, "Örnek 3: mesafe×miktar + komisyon = riskTutari");
  t.yakin(o3.maliyetR, 0.02, PAY, "Örnek 3: maliyet 0,02R");

  // Örnek 4 (Kaldıraçlı Long):
  //   bakiye=2000, risk=%1.5 → riskTutari = 30
  //   giris=60000, stop=59400 → fiyatMesafesi=600, mesafeYuzde=1
  //   miktar = 30 / 600 = 0.05, pozisyonDegeri = 3000, kaldirac=10 → gerekenTeminat = 3000 / 10 = 300
  //   Pozisyon değeri (3000) bakiyeyi (2000) aşıyor ama kaldıraç var ve teminat (300) bakiyenin altında: uyarı yok.
  const o4 = riskHesapla({ bakiye: 2000, riskYuzde: 1.5, giris: 60000, stop: 59400, kaldirac: 10 });
  t.esit(o4.yon, "long", "Örnek 4: yön long");
  t.yakin(o4.riskTutari, 30, PAY, "Örnek 4: risk tutarı 30");
  t.yakin(o4.mesafeYuzde, 1, PAY, "Örnek 4: mesafe %1");
  t.yakin(o4.miktar, 0.05, PAY, "Örnek 4: miktar 0,05");
  t.yakin(o4.pozisyonDegeri, 3000, PAY, "Örnek 4: pozisyon değeri 3000");
  t.yakin(o4.gerekenTeminat, 300, PAY, "Örnek 4: gereken teminat 300");
  t.esit(o4.uyari, null, "Örnek 4: kaldıraçla teminat bakiyenin altında, uyarı yok");

  // Örnek 5 (Short: komisyon + kaldıraç + hedef hepsi birlikte):
  //   bakiye=4000, risk=%2.5 → riskTutari = 100
  //   giris=200, stop=208 → yon="short", fiyatMesafesi=8, mesafeYuzde=4
  //   komisyonYuzde=0.5 (c=0.005) → c*(giris+stop) = 0.005*408 = 2.04
  //   miktar = 100 / (8 + 2.04) = 100 / 10.04 = 2500 / 251
  //   pozisyonDegeri = (2500/251) * 200 = 500000 / 251
  //   komisyonTutari = 2.04 * 2500 / 251 = 5100 / 251
  //   kaldirac=5 → gerekenTeminat = (500000/251) / 5 = 100000 / 251
  //   hedef=180 → hedefte komisyon c*(200+180) = 1.9; hedefKazanc = (20 - 1.9) * 2500/251 = 45250 / 251
  //   rr = 20 / 8 = 2.5, maliyetR = 2 * 0.005 * 200 / 8 = 0.25, netRR = 2.25
  const o5 = riskHesapla({ bakiye: 4000, riskYuzde: 2.5, giris: 200, stop: 208, hedef: 180, kaldirac: 5, komisyonYuzde: 0.5 });
  t.esit(o5.yon, "short", "Örnek 5: yön short");
  t.yakin(o5.riskTutari, 100, PAY, "Örnek 5: risk tutarı 100");
  t.yakin(o5.fiyatMesafesi, 8, PAY, "Örnek 5: fiyat mesafesi 8");
  t.yakin(o5.mesafeYuzde, 4, PAY, "Örnek 5: mesafe %4");
  t.yakin(o5.miktar, 2500 / 251, PAY, "Örnek 5: miktar 2500/251");
  t.yakin(o5.pozisyonDegeri, 500000 / 251, PAY, "Örnek 5: pozisyon değeri 500000/251");
  t.yakin(o5.komisyonTutari, 5100 / 251, PAY, "Örnek 5: komisyon tutarı 5100/251");
  t.yakin(o5.gerekenTeminat, 100000 / 251, PAY, "Örnek 5: gereken teminat 100000/251");
  t.yakin(o5.hedefKazanc, 45250 / 251, PAY, "Örnek 5: net hedef kazanç 45250/251");
  t.yakin(o5.rr, 2.5, PAY, "Örnek 5: rr (brüt, 1R = fiyat mesafesi) 2,5");
  t.yakin(o5.maliyetR, 0.25, PAY, "Örnek 5: maliyet 0,25R");
  t.yakin(o5.netRR, 2.25, PAY, "Örnek 5: net rr 2,25");

  // Örnek 6 (Defter'le aynılık): giris=100, stop=99, hedef=103, varsayılan komisyon %0,5 (MALIYET/2).
  //   rr = 3 / 1 = 3, maliyetR = 2 * 0.005 * 100 / 1 = 1 (Defter: MALIYET * giris / 1R = 0.01 * 100 / 1 = 1), netRR = 2
  //   bakiye=1000, risk=%1 → 10; payda = 1 + 0.005 * 199 = 1.995 → miktar = 10 / 1.995 = 2000 / 399
  const o6 = riskHesapla({ bakiye: 1000, riskYuzde: 1, giris: 100, stop: 99, hedef: 103, komisyonYuzde: b.calistir("RISK_KOMISYON_VARSAYILAN") });
  const d6 = hesapla({ yon: "long", giris: 100, stop: 99, hedef: 103, cikis: 103 });
  t.yakin(o6.rr, 3, PAY, "Örnek 6: rr 3");
  t.yakin(o6.maliyetR, 1, PAY, "Örnek 6: maliyet 1R");
  t.yakin(o6.netRR, 2, PAY, "Örnek 6: net rr 2");
  t.esit([o6.rr, o6.maliyetR, o6.netRR].map((x) => Math.round(x * 1e9)), [d6.planRR, d6.maliyet, d6.net].map((x) => Math.round(x * 1e9)),
    "Örnek 6: rr / maliyet / net rr Defter'in hesapla() planRR / maliyet / net değeriyle aynı");
  t.yakin(o6.miktar, 2000 / 399, PAY, "Örnek 6: miktar 2000/399");
  t.yakin(o6.komisyonTutari, 1990 / 399, PAY, "Örnek 6: stopta komisyon 0,995 × miktar");
  // Short tarafı da aynı: giris=100, stop=101, hedef=96 → rr 4, maliyet 1, net 3.
  const o6s = riskHesapla({ bakiye: 1000, riskYuzde: 1, giris: 100, stop: 101, hedef: 96, komisyonYuzde: 0.5 });
  const d6s = hesapla({ yon: "short", giris: 100, stop: 101, hedef: 96, cikis: 96 });
  t.yakin(o6s.netRR, d6s.net, PAY, "Örnek 6 short: net rr Defter'le aynı (3)");

  // Uyarılar (sonuç yine hesaplanır):
  //   bakiye=1000, risk=%2 → 20; giris=50000, stop=49900 → mesafe 100 → miktar 0.2, pozisyonDegeri 10000 > 1000
  const u1 = riskHesapla({ bakiye: 1000, riskYuzde: 2, giris: 50000, stop: 49900 });
  t.dogru(!u1.hata && Number.isFinite(u1.miktar) && /Pozisyon değeri bakiyeyi aşıyor/.test(u1.uyari || ""), "Uyarı 1: kaldıraçsız pozisyon değeri bakiyeyi aşınca uyarı, sonuç yine var");
  //   kaldirac=20 → teminat 10000/20 = 500 ≤ 1000: uyarı yok
  t.esit(riskHesapla({ bakiye: 1000, riskYuzde: 2, giris: 50000, stop: 49900, kaldirac: 20 }).uyari, null, "Uyarı 2: kaldıraçla teminat (500) bakiyenin altında: uyarı yok");
  //   kaldirac=5 → teminat 10000/5 = 2000 > 1000: uyarı
  const u3 = riskHesapla({ bakiye: 1000, riskYuzde: 2, giris: 50000, stop: 49900, kaldirac: 5 });
  t.yakin(u3.gerekenTeminat, 2000, PAY, "Uyarı 3: teminat 2000");
  t.dogru(/teminat bakiyeyi aşıyor/.test(u3.uyari || ""), "Uyarı 3: gereken teminat bakiyeyi aşınca uyarı");
  //   Sınırda: pozisyon değeri tam bakiye (10 × 100 = 1000) → aşmıyor
  t.esit(riskHesapla({ bakiye: 1000, riskYuzde: 1, giris: 100, stop: 99 }).uyari, null, "Uyarı 4: pozisyon değeri bakiyeye eşitse uyarı yok");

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

  // ─── 2. Arayüz: sağ sütundaki bölüm ────────────────────────────────────────
  const s = await ac(t, { [DEPO.konum]: replayKonumu(), [DEPO.ayar]: { stratejiId: "s1" } });
  const sonKapanis = () => s.calistir(() => durum.mumlar[durum.i][4]);
  const girisOku = () => s.calistir(() => sayiOku(document.querySelector('[data-rk="giris"]').value));
  const seritRisk = () => s.calistir(() => document.querySelector('#simge-serit [data-bolum="risk"]')?.getAttribute("aria-pressed"));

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
  t.esit(await s.calistir(() => [...document.querySelectorAll("#simge-serit [data-bolum]")].map((d) => d.dataset.bolum)),
    ["emir", "risk", "oturum", "olaylar"], "simge şeridinde Risk simgesi Emir'in altında");
  t.esit(await s.calistir(() => document.querySelector("#emir").nextElementSibling?.id), "risk", "sağ sütunda Risk bölümü Emir'in altında");
  t.esit(await gorunur(s, "#risk"), false, "bölüm ilk açılışta gizli");

  await s.ogeyeTikla("#risk-dugme");
  await s.kare(3);
  t.esit(await gorunur(s, "#risk .rk-panel"), true, "düğmeye basınca hesaplayıcı sağ sütunda açılır");
  t.esit(await s.calistir(() => document.querySelector("#risk-dugme").getAttribute("aria-pressed")), "true", "bölüm açıkken düğme basılı");
  t.esit(await seritRisk(), "true", "bölüm açılınca şeritte Risk simgesi seçili");
  t.esit([await gorunur(s, "#emir"), await gorunur(s, "#oturum"), await gorunur(s, "#olaylar")], [true, true, true], "hesaplayıcı açıkken Emir, Oturum ve Olaylar görünür");
  t.esit(await s.calistir(() => [bilesenAcik(), document.querySelector("#sag-panel").children.length]), [false, 0], "hesaplayıcı pencere değil: kısayol kapısı açık, ayar paneli yuvası boş");
  t.esit(await s.calistir(() => document.querySelector("[data-rk-hata]").getAttribute("aria-live")), "polite", "ipucu/hata mesajı aria-live=polite");

  // Varsayılanlar: komisyon projenin maliyet modelinden (%0,5), giriş son fiyat (açılmış son mumun kapanışı).
  t.esit(await s.calistir(() => sayiOku(document.querySelector('[data-rk="komisyonYuzde"]').value)), 0.5, "komisyon varsayılanı %0,5 (ortak.js MALIYET / 2)");
  t.yakin(await girisOku(), await sonKapanis(), PAY, "giriş varsayılanı açılmış son mumun kapanışı");

  // Defter'le aynı örnek: 100 / 99 / 103, komisyon varsayılan → R/ödül 3, maliyet 1R, net 2R (Defter'in net R'si).
  await degerYaz(s, '[data-rk="bakiye"]', "1000");
  await degerYaz(s, '[data-rk="riskYuzde"]', "1");
  await degerYaz(s, '[data-rk="giris"]', "100");
  await degerYaz(s, '[data-rk="stop"]', "99");
  await degerYaz(s, '[data-rk="hedef"]', "103");
  await s.kare(2);
  t.esit([await metin(s, '[data-rk-cikti="rr"]'), await metin(s, '[data-rk-cikti="maliyetR"]'), await metin(s, '[data-rk-cikti="netRR"]')],
    ["3,00R", "1,00R", "2,00R"], "100/99/103: risk/ödül 3,00R, maliyet 1,00R, net 2,00R");
  const defterNet = await s.calistir(() => R_BICIMI.format(hesapla({ yon: "long", giris: 100, stop: 99, hedef: 103, cikis: 103 }).net) + "R");
  t.esit(await metin(s, '[data-rk-cikti="netRR"]'), defterNet, "net risk/ödül Defter'in hesapla() net R'siyle aynı");
  t.esit([await metin(s, '[data-rk-cikti="miktar"]'), await metin(s, '[data-rk-cikti="komisyonTutari"]'), await metin(s, '[data-rk-cikti="hedefKazanc"]')],
    ["5,012531 BTC", "4,99", "9,95"], "100/99/103: miktar 2000/399, stopta komisyon 1990/399, net hedef kazanç 3970/399");
  t.esit(await gorunur(s, "[data-rk-uyari]"), false, "pozisyon değeri bakiyenin altında: uyarı satırı yok");

  // Örnek 5 değerleri, Türkçe virgüllü girdi.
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
  t.esit(await metin(s, '[data-rk-cikti="miktar"]'), "9,960159 BTC", "sonuç miktarı: 2500/251 BTC");
  t.esit(await metin(s, '[data-rk-cikti="pozisyonDegeri"]'), "1.992,03", "sonuç pozisyon değeri Türkçe biçimde");
  t.esit(await metin(s, '[data-rk-cikti="riskTutari"]'), "100,00", "sonuç risk tutarı Türkçe biçimde");
  t.esit(await metin(s, '[data-rk-cikti="mesafe"]'), "8,00 (%4,00)", "sonuç stop mesafesi Türkçe biçimde");
  t.esit(await metin(s, '[data-rk-cikti="komisyonTutari"]'), "20,32", "sonuç komisyon tutarı (5100/251)");
  t.esit(await metin(s, '[data-rk-cikti="gerekenTeminat"]'), "398,41", "sonuç gereken teminat (100000/251)");
  t.esit(await metin(s, '[data-rk-cikti="hedefKazanc"]'), "180,28", "sonuç net hedef kazanç (45250/251)");
  t.esit([await metin(s, '[data-rk-cikti="rr"]'), await metin(s, '[data-rk-cikti="maliyetR"]'), await metin(s, '[data-rk-cikti="netRR"]')],
    ["2,50R", "0,25R", "2,25R"], "sonuç risk/ödül, maliyet, net risk/ödül");

  // Uyarı satırı: kaldıraçsız pozisyon değeri bakiyeyi aşıyor; kaldıraçla teminat aşıyor; yeterli kaldıraçta yok.
  //   bakiye 1000, risk %10 → 100; 50000 / 49900, komisyon %0,5: payda = 100 + 0,005 × 99900 = 599,5
  //   miktar = 100 / 599,5 ≈ 0,1668 → pozisyon değeri ≈ 8340 > 1000; kaldıraç 5 → teminat ≈ 1668 > 1000; kaldıraç 20 → ≈ 417
  await degerYaz(s, '[data-rk="bakiye"]', "1000");
  await degerYaz(s, '[data-rk="riskYuzde"]', "10");
  await degerYaz(s, '[data-rk="giris"]', "50000");
  await degerYaz(s, '[data-rk="stop"]', "49900");
  await degerYaz(s, '[data-rk="hedef"]', "");
  await degerYaz(s, '[data-rk="kaldirac"]', "");
  await s.kare(2);
  t.esit([await gorunur(s, "[data-rk-tablo]"), await gorunur(s, "[data-rk-uyari]")], [true, true], "kaldıraçsız pozisyon değeri bakiyeyi aşınca sonuç ve uyarı satırı görünür");
  t.dogru(/Pozisyon değeri bakiyeyi aşıyor/.test(await metin(s, "[data-rk-uyari]") || ""), "uyarı metni: pozisyon değeri bakiyeyi aşıyor");
  const uyariRengi = await s.calistir(() => {
    const h = masaRengi("uyari"), n = parseInt(h.slice(1), 16);
    return [getComputedStyle(document.querySelector("[data-rk-uyari]")).color, `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`];
  });
  t.esit(uyariRengi[0], uyariRengi[1], "uyarı satırı --m-uyari renginde");
  await degerYaz(s, '[data-rk="kaldirac"]', "5");
  await s.kare(1);
  t.dogru(/teminat bakiyeyi aşıyor/.test(await metin(s, "[data-rk-uyari]") || "") && await gorunur(s, "[data-rk-uyari]"), "kaldıraç 5: teminat bakiyeyi aşıyor uyarısı");
  await degerYaz(s, '[data-rk="kaldirac"]', "20");
  await s.kare(1);
  t.esit(await gorunur(s, "[data-rk-uyari]"), false, "kaldıraç 20: teminat yetiyor, uyarı kalkar");

  // Hedef stopla aynı tarafa yazılınca hata çıkar.
  await degerYaz(s, '[data-rk="hedef"]', "49000");
  await s.kare(1);
  t.esit(await gorunur(s, "[data-rk-tablo]"), false, "hatalı hedefte sonuç tablosu gizlenir");
  t.dogru(/aynı tarafta/i.test(await metin(s, "[data-rk-hata]") || ""), "hatalı hedefte Türkçe hata mesajı görünür");

  // Depoda ayar.risk kaydedilmiş, diğer alanlara (stratejiId) dokunulmamış.
  const depoAyar = await depoOku(s, DEPO.ayar);
  t.esit(depoAyar.stratejiId, "s1", "backtest-replay-ayar içindeki diğer alanlara dokunulmaz");
  t.esit(depoAyar.risk, { bakiye: 1000, riskYuzde: 10, kaldirac: 20, komisyonYuzde: 0.5, acik: true }, "ayar.risk depoya kaydedildi (açık durumu dahil)");

  // ─── Replay sürerken açık kalır: kısayollar ve grafiğe tık çalışır ─────────
  await degerYaz(s, '[data-rk="hedef"]', "");
  await s.calistir(() => document.querySelector('[data-rk="stop"]').focus());
  const bos = await s.calistir(() => { const r = document.querySelector("#grafik").getBoundingClientRect(); return { x: Math.round(r.left + 140), y: Math.round(r.top + r.height * 0.85) }; });
  await s.tikla(bos.x, bos.y);
  await s.kare(2);
  t.esit([await gorunur(s, "#risk .rk-panel"), await s.calistir(() => !!document.activeElement?.closest?.("#risk"))], [true, false],
    "grafiğe tık bölümü kapatmaz, odak alandan çıkar");
  const i0 = await s.calistir(() => durum.i);
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit(await s.calistir(() => durum.i), i0 + 1, "hesaplayıcı açıkken → sonraki mumu açar");
  const cizimSayisi = () => s.calistir(() => (cizim.depo[durum.parite] || []).length);
  const n0 = await cizimSayisi();
  await s.tus("y");
  await s.tikla(bos.x, bos.y);
  await s.kare(2);
  t.esit(await cizimSayisi(), n0 + 1, "hesaplayıcı açıkken araç kısayolu ve grafiğe tık çalışır (tık yutulmaz)");
  t.esit(await gorunur(s, "#risk .rk-panel"), true, "çizim yapınca da bölüm açık");

  // Esc alandan çıkar (sonraki kısayol sayfaya gider).
  await s.calistir(() => document.querySelector('[data-rk="stop"]').focus());
  await s.tus("Escape");
  t.esit(await s.calistir(() => document.activeElement?.matches?.("input") ?? false), false, "alanda Esc odağı bırakır");

  // Son fiyatı izleme: giriş elle yazıldı (50000), yeni mumda değişmez; "son fiyat" düğmesi izlemeyi yeniden açar.
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit(await girisOku(), 50000, "elle yazılan giriş yeni mumda değişmez");
  await s.ogeyeTikla("[data-rk-son-fiyat]");
  await s.kare(1);
  t.yakin(await girisOku(), await sonKapanis(), PAY, "son fiyat düğmesi girişe açılmış son mumun kapanışını yazar");
  await s.calistir(() => document.activeElement?.blur());
  await s.tus("ArrowRight");
  await s.kare(2);
  t.yakin(await girisOku(), await sonKapanis(), PAY, "izlenirken giriş yeni mumda son fiyata güncellenir");
  t.dogru(/^\d/.test(await metin(s, '[data-rk-cikti="miktar"]') || ""), "güncellenen girişle sonuç yeniden hesaplandı");
  await s.tus("ArrowLeft");
  await s.kare(2);
  t.yakin(await girisOku(), await sonKapanis(), PAY, "bir mum geri alınınca da giriş son açık mumun kapanışı");

  // ─── Yenileme: ayarlar ve açık durumu kalır; giriş yine son fiyat ──────────
  await yenile(s);
  await s.kare(3);
  t.esit(await gorunur(s, "#risk .rk-panel"), true, "yenilemeden sonra bölüm açık gelir (ayar.risk.acik)");
  t.esit(await s.calistir(() => document.querySelector("#risk-dugme").getAttribute("aria-pressed")), "true", "yenilemede düğme basılı");
  const yenilenenAlanlar = await s.calistir(() => ({
    bakiye: sayiOku(document.querySelector('[data-rk="bakiye"]').value),
    riskYuzde: sayiOku(document.querySelector('[data-rk="riskYuzde"]').value),
    kaldirac: sayiOku(document.querySelector('[data-rk="kaldirac"]').value),
    komisyonYuzde: sayiOku(document.querySelector('[data-rk="komisyonYuzde"]').value),
  }));
  t.esit(yenilenenAlanlar, { bakiye: 1000, riskYuzde: 10, kaldirac: 20, komisyonYuzde: 0.5 }, "yenilemede bakiye, risk %, kaldıraç, komisyon % korunur");
  t.yakin(await girisOku(), await sonKapanis(), PAY, "yenilemeden sonra giriş yine son açık mumun kapanışı");

  // ─── Kapatma ve simge şeridi ───────────────────────────────────────────────
  await s.ogeyeTikla("#risk .rk-kapat");
  await s.kare(2);
  t.esit([await gorunur(s, "#risk"), await s.calistir(() => document.querySelector("#risk-dugme").getAttribute("aria-pressed")), (await depoOku(s, DEPO.ayar)).risk.acik],
    [false, "false", false], "✕ bölümü kapatır, düğme pasif, tercih yazılır");
  t.esit(await s.calistir(() => document.querySelector('#simge-serit [aria-pressed="true"]')?.dataset.bolum), "emir", "bölüm kapanınca şeritte seçim Emir'e döner");
  await s.ogeyeTikla('#simge-serit [data-bolum="risk"]');
  await s.kare(3);
  t.esit([await gorunur(s, "#risk .rk-panel"), await seritRisk(), await s.calistir(() => document.querySelector("#risk-dugme").getAttribute("aria-pressed"))],
    [true, "true", "true"], "şeritteki Risk simgesi bölümü açar ve seçer");
  await s.ogeyeTikla('#simge-serit [data-bolum="risk"]');
  await s.kare(3);
  t.esit(await s.calistir(() => document.querySelector("#masa").classList.contains("sag-kapali")), true, "seçili Risk simgesine yeniden basınca sağ sütun kapanır (öbür simgeler gibi)");
  await s.ogeyeTikla("#risk-dugme");
  await s.kare(3);
  t.esit(await s.calistir(() => document.querySelector("#masa").classList.contains("sag-kapali")), true, "üst düğme bölüm açıkken kapatır (sütun kapalı kalır)");
  await s.ogeyeTikla("#risk-dugme");
  await s.kare(3);
  t.esit([await s.calistir(() => document.querySelector("#masa").classList.contains("sag-kapali")), await gorunur(s, "#risk .rk-panel"), await seritRisk()],
    [false, true, "true"], "sütun kapalıyken üst düğme sütunu açar ve bölümü gösterir");

  // 1366×768: sonuçların tamamı risk bölümünün içinde görünür (iç kaydırmada gizli kalmaz); sütun gerekirse kendisi kayar.
  await s.boyut(1366, 768);
  await s.kare(3);
  const kucuk = await s.calistir(() => {
    const inp = [...document.querySelectorAll("#risk input")], bul = (ad) => inp.find((i) => i.getAttribute("aria-label") === ad);
    const yaz = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
    yaz(bul("Stop"), String(Math.round(durum.mumlar[durum.i][4] * 0.97))); yaz(bul("Hedef"), String(Math.round(durum.mumlar[durum.i][4] * 1.06)));
    return true;
  });
  await s.kare(3);
  const olcu = await s.calistir(() => {
    const r = document.querySelector("#risk"), p = r.querySelector(".rk-panel"), sag = document.querySelector("#sag");
    sag.scrollTop = r.offsetTop;   // kullanıcı sütunu kaydırınca risk bölümünün tamamına ulaşabilmeli
    const son = [...p.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.trim() && e.offsetParent).at(-1);
    return { icKayma: p.scrollHeight - p.clientHeight, sonAltta: son.getBoundingClientRect().bottom <= sag.getBoundingClientRect().bottom + 1, bolumKayma: r.scrollHeight - r.clientHeight };
  });
  t.esit([kucuk, olcu.icKayma <= 1, olcu.bolumKayma <= 1, olcu.sonAltta], [true, true, true, true], "1366×768: risk sonuçları gizli iç kaydırmaya düşmez, son satıra ulaşılır");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
