"use strict";

// Birleştirme aşamasında (E4) düzeltilen kusurların testleri:
//  - bildirim ekrandayken altındaki çizim sürüklenebiliyor (Masa: bildirim grafiğin üstünde hiç çıkmaz; Olaylar ve şerit);
//  - ince zaman diliminde çizilen çizim kaba dilimde yerinde duruyor (diziX kesirli indekste ara değer verir).
const { DEPO, SAAT, replayKonumu, ac, veriBekle, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  // ─── Bildirim tıklamayı yutmuyor ───────────────────────────────────────────
  let s = await ac(t, { [DEPO.konum]: replayKonumu() });
  // Uzun bir uyarı ve bilgi: eskiden sağ altta, grafiğin üstünde çıkardı; şimdi Olaylar'da ve şeritte. Eski yerine
  // (grafiğin sağ altı) bir dikdörtgen konur: üstünde hiçbir şey yok, gövdesinden sürüklenir.
  const yer = await s.calistir(() => {
    bildir("İşlem kapandı: hedef. Bu bildirim ekrandayken altındaki çizim tutulabilmeli.", "warning");
    const g = document.querySelector("#grafik").getBoundingClientRect();
    const x = Math.round(g.right - 260), y = Math.round(g.bottom - 140);
    const a = noktaBul(x - 260 - g.left, y - 90 - g.top), c = noktaBul(x + 40 - g.left, y + 60 - g.top);
    cizimler().push({ id: 9001, tur: "kutu", n: [a, c] });
    cizimKaydet();
    yenidenCiz();
    const m = document.querySelector("#serit-mesaj");
    return { x, y, mesaj: !m.hidden && m.textContent.includes("Bu bildirim"), ustteki: document.elementFromPoint(x, y)?.closest("#grafik")?.id ?? null };
  });
  await s.kare();
  t.dogru(yer.mesaj, "uyarı şeritte görünüyor");
  t.esit(yer.ustteki, "grafik", "bildirim varken grafiğin o noktasında grafik var (üstünde bir şey yok)");
  const once = (await cizimListesi(s))[0].n;
  await s.surukle(yer.x, yer.y, yer.x - 120, yer.y - 50);
  await s.kare();
  const sonra = (await cizimListesi(s))[0].n;
  t.dogru(await s.calistir(() => !document.querySelector("#serit-mesaj").hidden), "sürükleme bittiğinde mesaj hâlâ şeritte");
  t.dogru(sonra[0].t < once[0].t && sonra[1].t < once[1].t && sonra[0].p > once[0].p && sonra[1].p > once[1].p,
    `bildirim varken dikdörtgen gövdesinden sürüklendi (${JSON.stringify(once)} → ${JSON.stringify(sonra)})`);
  t.esit(s.hatalar, [], "sayfada hata yok (bildirim)");

  // ─── İnce dilimde çizilen çizim kaba dilimde yerinde ───────────────────────
  // 15m'de, 4h ve 1D mumlarının sınırına denk gelmeyen zamanlara konmuş kutu, polyline ve Fibonacci. Kaba dilimde
  // her köşe, zamanını içeren mumun ortası ile sonraki mumun ortası arasında, mum içindeki oran kadar ileride durur.
  // (Düzeltmeden önce kütüphane kesirli indekste 0 döndürdüğü için bu çizimler grafiğin sol kenarına yığılıyordu.)
  const T0 = Date.UTC(2024, 0, 5, 4) / 1000; // bir 4h mumunun açılışı
  const ta = T0 + 5 * 900, tb = T0 + 86400 + 3 * 900, tc = T0 + 2 * 86400 + 4 * 3600 + 7 * 900;
  s = await ac(t, {
    [DEPO.konum]: { parite: "BTCUSDT", zd: "15m", replay: true, saat: SAAT },
    [DEPO.cizim]: { BTCUSDT: [
      { id: 1, tur: "kutu", n: [{ t: ta, p: 43000 }, { t: tc, p: 45000 }] },
      { id: 2, tur: "polyline", n: [{ t: ta, p: 44000 }, { t: tb, p: 46000 }, { t: tc, p: 43500 }] },
      { id: 3, tur: "fib", n: [{ t: tb, p: 42500 }, { t: tc, p: 45500 }] },
    ] },
  });
  // Köşelerin ekrandaki x'i (sayfanın kendi hesabı) ve bağımsız beklenen: zamanı içeren mum elle aranır.
  const olc = () => s.calistir(() => {
    const m = durum.mumlar, sure = ZD[durum.zd], g = document.querySelector("#grafik").getBoundingClientRect();
    const beklenen = (zaman) => {
      let j = 0;
      for (let k = 0; k < m.length && m[k][0] <= zaman; k++) j = k;
      const oran = (zaman - m[j][0]) / sure, xa = diziX(j), xb = diziX(j + 1);
      return { oran, xa, xb, x: xa + (xb - xa) * oran };
    };
    return { genislik: g.width, koseler: cizimler().flatMap((c) => c.n.map((n, k) => {
      const tutamak = tutamakKonumlari(c).find((h) => h.ti === k && h.pi === k);
      return { tur: c.tur, k, cizimX: xHesapla(n.t), tutamakX: tutamak?.x, ...beklenen(n.t) };
    })) };
  });
  for (const zd of ["4h", "1D"]) {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await veriBekle(s, "BTCUSDT", zd);
    const o = await olc();
    t.dogru(o.koseler.length === 7 && o.koseler.every((v) => v.oran > 0 && v.oran < 1), `${zd}: bütün köşeler mumun içine düşüyor (sınıra denk gelmiyor)`);
    t.dogru(o.koseler.every((v) => v.xa > 50 && v.xb > v.xa && v.xb < o.genislik), `${zd}: köşelerin mumları ekranda`);
    for (const v of o.koseler) {
      t.dogru(Math.abs(v.cizimX - v.x) < 1e-6 && v.cizimX > v.xa && v.cizimX < v.xb && Math.abs(v.tutamakX - v.x) < 1e-6,
        `${zd}: ${v.tur} köşe ${v.k} mumunun içinde, orantılı yerde (x ${v.cizimX}, mum ${v.xa}–${v.xb}, beklenen ${v.x})`);
    }
    await s.ekranGoruntusu(t.cikti(`birlestirme-${zd}.png`));
  }
  // 1D'de polyline'ın orta köşesi fareyle tutulur ve taşınır: tutamak çizildiği yerde tutuluyor.
  const kose = await s.calistir(() => {
    const g = document.querySelector("#grafik").getBoundingClientRect(), n = cizimler().find((c) => c.id === 2).n[1];
    return { x: g.left + xHesapla(n.t), y: g.top + yHesapla(n.p) };
  });
  const onceki = (await cizimListesi(s)).find((c) => c.id === 2).n;
  await s.surukle(kose.x, kose.y, kose.x - 90, kose.y + 40);
  await s.kare();
  const yeni = (await cizimListesi(s)).find((c) => c.id === 2).n;
  t.dogru(yeni[1].t < onceki[1].t && yeni[1].p < onceki[1].p && JSON.stringify([yeni[0], yeni[2]]) === JSON.stringify([onceki[0], onceki[2]]),
    `1D: mumun içindeki köşe yerinden tutulup taşındı, öbür köşeler yerinde (${JSON.stringify(onceki[1])} → ${JSON.stringify(yeni[1])})`);
  // Tam indekste davranış aynı; kesirli indeks iki komşunun arasında; sonlu olmayan indeks null.
  t.esit(await s.calistir(() => {
    const j = durum.i - 20, z = grafik.timeScale();
    return [diziX(j) === z.logicalToCoordinate(j - durum.ofset), Math.abs(diziX(j + 0.25) - (0.75 * diziX(j) + 0.25 * diziX(j + 1))) < 1e-9, diziX(NaN), diziX(Infinity)];
  }), [true, true, null, null], "diziX: tam indeks kütüphanenin verdiği, kesirli indeks ara değer, sonlu olmayan null");
  // Tersi: mumun genişliği boyunca aynı (tam) indeks; diziX(xtenDizi(x)) o mumun ortası.
  t.esit(await s.calistir(() => {
    const j = durum.i - 20, x = diziX(j), adim = diziX(j + 1) - x;
    return [xtenDizi(x), xtenDizi(x - adim * 0.4), xtenDizi(x + adim * 0.4), xtenDizi(x + adim * 0.6)].map((v) => v - j);
  }), [0, 0, 0, 1], "xtenDizi: x'in üstünde durduğu mumun tam indeksi");
  t.esit(s.hatalar, [], "sayfada hata yok (zaman dilimi)");
};
