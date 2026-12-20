"use strict";

const { DEPO, replayKonumu, ac, yenile, veriBekle, depoOku, sec } = require("./_yardimci");

module.exports = async (t) => {
  // ─── Saf hesap testleri (tarayıcısız) ──────────────────────────────────────
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/gorunum-cekirdek.js", "js/seans-zemin.js");
  const fmt = (sn) => new Date(sn * 1000).toISOString().slice(0, 16);

  t.esit(b.calistir(() => {
    const ay = seansZemin.ayarlar();
    return Object.fromEntries(Object.entries(ay).map(([k, s]) => [k, [s.acik, s.opaklik, s.bas, s.bit]]));
  }), {
    asya: [false, 14, "00:00", "09:00"],
    londra: [false, 14, "08:00", "17:00"],
    newYork: [false, 14, "13:00", "22:00"],
  }, "seanslar varsayılan kapalı ve doğru UTC saatleriyle tanımlı");

  const aralikMetni = (gun, sadece, parite = "BTCUSDT") => b.calistir((g, s, p) => {
    const ay = seansZemin.ayarlar();
    const liste = s ? [ay[s]] : Object.values(ay);
    return seansZemin.araliklar(g, g + 86400, liste, p).map((x) => [x.sol, x.sag]);
  }, gun, sadece, parite).map(([a, z]) => [fmt(a), fmt(z)]);

  // Kış (2024-01-15): standart UTC saatleri
  t.esit(aralikMetni(Date.UTC(2024, 0, 15) / 1000), [
    ["2024-01-15T00:00", "2024-01-15T09:00"],
    ["2024-01-15T08:00", "2024-01-15T17:00"],
    ["2024-01-15T13:00", "2024-01-15T22:00"],
  ], "kışın Asya, Londra ve New York standart UTC saatlerinde");

  // Yaz (2024-07-15): Londra BST (+1) ve New York EDT (+1 kayma → 12:00-21:00 UTC)
  t.esit(aralikMetni(Date.UTC(2024, 6, 15) / 1000), [
    ["2024-07-15T00:00", "2024-07-15T09:00"],
    ["2024-07-15T07:00", "2024-07-15T16:00"],
    ["2024-07-15T12:00", "2024-07-15T21:00"],
  ], "yazın Londra ve New York yaz saatiyle 1 saat erken açılır");

  // Yaz saati geçiş günleri
  t.esit([
    aralikMetni(Date.UTC(2024, 2, 10) / 1000, "newYork"),
    aralikMetni(Date.UTC(2024, 2, 31) / 1000, "londra"),
    aralikMetni(Date.UTC(2024, 10, 3) / 1000, "newYork"),
    aralikMetni(Date.UTC(2024, 9, 27) / 1000, "londra"),
  ], [
    [["2024-03-10T12:00", "2024-03-10T21:00"]],
    [["2024-03-31T07:00", "2024-03-31T16:00"]],
    [["2024-11-03T13:00", "2024-11-03T22:00"]],
    [["2024-10-27T08:00", "2024-10-27T17:00"]],
  ], "ABD ve İngiltere ilkbahar/sonbahar yaz saati geçiş günleri doğru");

  // İstanbul saat karşılığı (kış vs yaz)
  t.esit(b.calistir(() => {
    const kis = Date.UTC(2024, 0, 15) / 1000, yaz = Date.UTC(2024, 6, 15) / 1000;
    const ay = seansZemin.ayarlar();
    return {
      kis: Object.fromEntries(Object.entries(ay).map(([k, s]) => [k, [seansZemin.istanbulSaati(k, s.bas, kis), seansZemin.istanbulSaati(k, s.bit, kis)]])),
      yaz: Object.fromEntries(Object.entries(ay).map(([k, s]) => [k, [seansZemin.istanbulSaati(k, s.bas, yaz), seansZemin.istanbulSaati(k, s.bit, yaz)]])),
    };
  }), {
    kis: { asya: ["03:00", "12:00"], londra: ["11:00", "20:00"], newYork: ["16:00", "01:00"] },
    yaz: { asya: ["03:00", "12:00"], londra: ["10:00", "19:00"], newYork: ["15:00", "00:00"] },
  }, "İstanbul saatleri kış ve yaz saatiyle doğru gösterilir");

  // Gece devreden aralık, başlangıç === bitiş ve sınırlı pencere
  t.esit(b.calistir(() => {
    const g = Date.UTC(2024, 0, 15) / 1000;
    const ay = seansZemin.ayarlar();
    const gece = seansZemin.araliklar(g, g + 86400, [{ ...ay.asya, bas: "22:00", bit: "06:00" }]);
    const bos = seansZemin.araliklar(g, g + 86400, [{ ...ay.asya, bas: "08:00", bit: "08:00" }]);
    const ikiGun = seansZemin.araliklar(g, g + 2 * 86400, [ay.londra]);
    return [gece.length, gece.every((x) => x.sag - x.sol === 8 * 3600), bos.length, ikiGun.length];
  }), [2, true, 0, 2], "gece devreden aralık bölünmez, eşit saat boş, yalnız istenen aralık hesaplanır");

  // Forex (NY+7) paritelerinde saat çevirisi: GBPUSD kış (+2), yaz (+3), ara dönem (ABD yaz / İngiltere kış: +3); BTCUSDT değişmez.
  t.esit([
    aralikMetni(Date.UTC(2024, 0, 17) / 1000, "londra", "GBPUSD"),
    aralikMetni(Date.UTC(2024, 6, 17) / 1000, "londra", "GBPUSD"),
    aralikMetni(Date.UTC(2024, 2, 18) / 1000, "londra", "GBPUSD"),
    aralikMetni(Date.UTC(2024, 0, 17) / 1000, "londra", "BTCUSDT"),
    aralikMetni(Date.UTC(2024, 6, 17) / 1000, "londra", "BTCUSDT"),
  ], [
    [["2024-01-17T10:00", "2024-01-17T19:00"]],
    [["2024-07-17T10:00", "2024-07-17T19:00"]],
    [["2024-03-18T11:00", "2024-03-18T20:00"]],
    [["2024-01-17T08:00", "2024-01-17T17:00"]],
    [["2024-07-17T07:00", "2024-07-17T16:00"]],
  ], "GBPUSD (NY+7) Londra saatleri grafik saatine çevrilir, BTCUSDT değişmez");

  // ─── Tarayıcı testleri ─────────────────────────────────────────────────────
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  await s.tema(true);
  await s.kare(3);

  // Koyu zeminde (#0c0c0d) Asya rengi (#8b71d4) belirgin mor piksel üretir.
  const morMu = (p) => p[3] > 200 && p[0] > 60 && p[2] > 90 && p[2] - p[0] > 15;
  const pikselOku = (x, y) => s.calistir((px, py) => {
    const el = document.querySelector("#grafik"), r = el.getBoundingClientRect();
    let son = [12, 12, 13, 255];
    for (const cv of el.querySelectorAll("canvas")) {
      const b = cv.getBoundingClientRect(), lx = px - (b.left - r.left), ly = py - (b.top - r.top);
      if (lx < 0 || ly < 0 || lx >= b.width || ly >= b.height) continue;
      const d = cv.getContext("2d").getImageData(Math.floor(lx * cv.width / b.width), Math.floor(ly * cv.height / b.height), 1, 1).data;
      if (d[3] > 0) son = [...d];
    }
    return son;
  }, x, y);
  const seritMorSayisi = (y, basX = 10, bitX = null) => s.calistir((py, bx, ex) => {
    const el = document.querySelector("#grafik"), r = el.getBoundingClientRect();
    const sag = ex ?? Math.floor(grafik.timeScale().width() - 4);
    let sayi = 0;
    for (const cv of el.querySelectorAll("canvas")) {
      const b = cv.getBoundingClientRect();
      const x0 = Math.max(0, Math.floor((bx - (b.left - r.left)) * cv.width / b.width));
      const x1 = Math.min(cv.width, Math.floor((sag - (b.left - r.left)) * cv.width / b.width));
      const ly = py - (b.top - r.top);
      if (x1 <= x0 || ly < 0 || ly >= b.height) continue;
      const d = cv.getContext("2d").getImageData(x0, Math.floor(ly * cv.height / b.height), x1 - x0, 1).data;
      for (let k = 0; k < d.length; k += 4) {
        if (d[k + 3] > 200 && d[k] > 60 && d[k + 2] > 90 && d[k + 2] - d[k] > 15) sayi++;
      }
    }
    return sayi;
  }, y, basX, bitX);
  const mumX = (j) => s.calistir((idx) => Math.round(diziX(idx)), j);

  t.esit(await seritMorSayisi(2), 0, "varsayılan kapalıyken seans zemini çizilmez");

  await s.ogeyeTikla("#gorunum-dugme");
  await s.ogeyeTikla('[data-ga-bolum="5"]');
  t.esit(await s.calistir(() => [...document.querySelectorAll(".ga-ist")].map((e) => e.textContent)),
    await s.calistir(() => Object.entries(seansZemin.ayarlar()).flatMap(([k, x]) => [
      seansZemin.istanbulSaati(k, x.bas) + " TSİ", seansZemin.istanbulSaati(k, x.bit) + " TSİ",
    ])), "Seanslar bölümünde İstanbul saat etiketleri gösterilir");

  // Başlangıç saatini değiştirince TSİ etiketi güncellenir, sonra 00:00'a döndürülür.
  await s.calistir(() => {
    const el = document.querySelector('[aria-label="Asya başlangıç (UTC)"]');
    el.value = "01:00";
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  t.esit(await s.calistir(() => document.querySelector(".ga-ist").textContent), "04:00 TSİ",
    "Asya başlangıç saati değişince İstanbul etiketi güncellenir");
  await s.calistir(() => {
    const el = document.querySelector('[aria-label="Asya başlangıç (UTC)"]');
    el.value = "00:00";
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });

  // Asya açılır ve opaklık 100 yapılır (belirgin piksel ölçümü için).
  await s.ogeyeTikla('[aria-label="Asya seansını göster"]');
  await s.ogeyeTikla('[aria-label="Asya opaklığı"]');
  await s.tus("End");
  await s.kare(3);

  const i0 = await s.calistir(() => durum.i);
  const asyaX = await mumX(i0 - 4); // 09.01.2024 04:00 UTC → Asya (00:00–09:00) içinde
  const disX = await mumX(i0 - 1);  // 09.01.2024 16:00 UTC → Asya dışında
  const gelecekX = await s.calistir(() => Math.ceil(diziX(durum.i + 0.5) + 12));

  t.dogru(morMu(await pikselOku(asyaX, 2)) && morMu(await pikselOku(asyaX, 18)),
    "bant kipinde Asya mumu hem üstte hem aşağıda boyalıdır");
  t.esit(morMu(await pikselOku(disX, 18)), false, "Asya dışı mum bantta boyalı değildir");
  t.esit(await seritMorSayisi(18, gelecekX), 0, "replay geleceğindeki boşlukta seans çizilmez");

  // Üstte ince şerit kipi
  await s.ogeyeTikla('[data-ga="seansBicim"]');
  await s.ogeyeTikla('.bl-acilir [role="option"][data-deger="serit"]');
  await s.kare(3);
  t.dogru(morMu(await pikselOku(asyaX, 2)), "şerit kipinde Asya mumu üstte boyalıdır");
  t.esit(morMu(await pikselOku(asyaX, 18)), false, "şerit kipinde aşağıda bant çizilmez");

  await s.ogeyeTikla(".ga-alt .bl-birincil");
  const kayit = await depoOku(s, DEPO.ayar);
  t.esit([kayit.gorunum?.ortak?.seanslar?.asya?.acik, kayit.gorunum?.ortak?.seansBicim],
    [true, "serit"], "Tamam seans ayarlarını ve şerit kipini kaydeder");

  await yenile(s);
  await s.tema(true);
  await s.kare(3);
  t.dogru((await seritMorSayisi(2)) > 0, "yenilemeden sonra seans şeridi kalıcıdır");

  // Günlük (1D) dilimde çizilmez; 4h'e dönünce geri gelir.
  await s.ogeyeTikla('#zd-secici input[value="1D"]');
  await veriBekle(s, "BTCUSDT", "1D");
  t.esit(await seritMorSayisi(2), 0, "günlük zaman diliminde seans çizilmez");
  await s.ogeyeTikla('#zd-secici input[value="4h"]');
  await veriBekle(s, "BTCUSDT", "4h");
  t.dogru((await seritMorSayisi(2)) > 0, "4h'e dönünce seans şeridi yeniden çizilir");

  // Kör seansta gizlenir; bitince geri gelir.
  await s.ogeyeTikla("#kor-dugme");
  await s.kare(3);
  t.dogru(await s.calistir(() => korAcik()), "kör seans açıldı");
  t.esit(await seritMorSayisi(2), 0, "kör seansta seans zemini gizlenir (tarih sızdırmaz)");
  await s.calistir(() => korBitir());
  // Çizim sonraki karelerde gelir; yüklü bilgisayarda üç kare yetmeyebilir: gelene kadar (en çok 5 sn) bakılır.
  for (let k = 0; k < 50 && (await seritMorSayisi(2)) === 0; k++) await s.bekle(100);
  t.dogru((await seritMorSayisi(2)) > 0, "kör seans bitince seans şeridi yeniden çizilir");

  // ─── GBPUSD (NY+7) kış ve yaz Londra açılışı + BTCUSDT önbellek geçişi ───
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay, { ad: "replay bitti (GBPUSD seans)" });
  await sec(s, "#parite", "GBPUSD");
  await veriBekle(s, "GBPUSD", "4h");
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await veriBekle(s, "GBPUSD", "1h");

  await s.ogeyeTikla("#gorunum-dugme");
  await s.ogeyeTikla('[data-ga-bolum="5"]');
  t.esit(await s.calistir(() => [...document.querySelectorAll(".ga-ist")].map((e) => e.textContent)),
    await s.calistir(() => Object.entries(seansZemin.ayarlar()).flatMap(([k, x]) => [
      seansZemin.istanbulSaati(k, x.bas) + " TSİ", seansZemin.istanbulSaati(k, x.bit) + " TSİ",
    ])), "GBPUSD seçiliyken paneldeki saat etiketleri İstanbul saati olarak kalır");

  const gaKaydirTikla = async (secici) => {
    await s.calistir((sc) => { document.querySelector(sc)?.scrollIntoView({ block: "center" }); }, secici);
    await s.kare(1);
    await s.ogeyeTikla(secici);
  };
  await gaKaydirTikla('[data-ga="seansBicim"]');
  await s.ogeyeTikla('.bl-acilir [role="option"][data-deger="bant"]');
  await gaKaydirTikla('[aria-label="Asya seansını göster"]');
  await gaKaydirTikla('[aria-label="Londra seansını göster"]');
  await gaKaydirTikla('[aria-label="Londra opaklığı"]');
  await s.tus("End");
  await s.ogeyeTikla(".ga-alt .bl-birincil");
  await s.kare(3);

  const maviMu = (p) => p[3] > 200 && p[2] > 140 && p[1] > 100 && p[2] - p[0] > 80;
  const saatMaviMi = async (yil, ay, gun, saat) => {
    const an = Date.UTC(yil, ay, gun, saat) / 1000; // ad t olamaz: test nesnesini gölgeler
    const x = await s.calistir((hedef) => {
      const idx = durum.mumlar.findIndex((m) => m[0] === hedef);
      if (idx < 0) return null;
      gorunumuKur(idx - 30, idx + 30);
      return idx;
    }, an);
    t.dogru(x !== null, `${yil}-${String(ay + 1).padStart(2, "0")}-${String(gun).padStart(2, "0")} ${String(saat).padStart(2, "0")}:00 mumu bulundu`);
    await s.kare(3);
    // Mumun ortasından ızgara çizgisi geçebilir; aynı mumun içinde 4 piksel yanı okunur (mum ~22 piksel).
    const px = (await mumX(x)) + 4;
    return maviMu(await pikselOku(px, 18));
  };

  // GBPUSD kış (2024-01-17, Çarşamba): 08:00 UTC + 2s (EST+7) = 10:00 açılış, 19:00 kapanış.
  t.esit([
    await saatMaviMi(2024, 0, 17, 8),
    await saatMaviMi(2024, 0, 17, 9),
    await saatMaviMi(2024, 0, 17, 10),
    await saatMaviMi(2024, 0, 17, 18),
    await saatMaviMi(2024, 0, 17, 19),
  ], [false, false, true, true, false], "GBPUSD kış günü (2024-01-17) Londra 10:00–19:00 mumlarında çizilir");

  // GBPUSD yaz (2024-07-17, Çarşamba): 07:00 UTC + 3s (EDT+7) = 10:00 açılış, 19:00 kapanış.
  t.esit([
    await saatMaviMi(2024, 6, 17, 7),
    await saatMaviMi(2024, 6, 17, 9),
    await saatMaviMi(2024, 6, 17, 10),
    await saatMaviMi(2024, 6, 17, 18),
    await saatMaviMi(2024, 6, 17, 19),
  ], [false, false, true, true, false], "GBPUSD yaz günü (2024-07-17) Londra 10:00–19:00 mumlarında çizilir");

  // BTCUSDT (UTC): aynı günlerle hem değişmediğini hem bellek.forex önbelleğinin geçersizlendiğini sına.
  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "1h");
  t.esit([
    await saatMaviMi(2024, 6, 17, 6),
    await saatMaviMi(2024, 6, 17, 7),
    await saatMaviMi(2024, 6, 17, 15),
    await saatMaviMi(2024, 6, 17, 16),
  ], [false, true, true, false], "BTCUSDT yaz günü (2024-07-17) Londra 07:00–16:00 UTC mumlarında çizilir");
  t.esit([
    await saatMaviMi(2024, 0, 17, 7),
    await saatMaviMi(2024, 0, 17, 8),
    await saatMaviMi(2024, 0, 17, 16),
    await saatMaviMi(2024, 0, 17, 17),
  ], [false, true, true, false], "BTCUSDT kış günü (2024-01-17) Londra 08:00–17:00 UTC mumlarında çizilir");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
