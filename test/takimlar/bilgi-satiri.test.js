"use strict";

// Bilgi satırı (grafiğin sol üstü): farenin üstündeki mumun değerleri, fare grafikte değilken son açık mum;
// replay'de açılmamış mum hiçbir yoldan görünmez; DOM'a yalnızca metin değişince yazılır; işlem kartı ve çizim
// çubuğuyla çakışmaz; açık ve koyu tema.
const { DEPO, replayKonumu, ac, veriBekle, sec } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  await s.tema(false);
  await s.kare(3);
  const g = await s.kutu("#grafik");
  const i0 = await s.calistir(() => durum.i);
  const satir = () => s.calistir(() => {
    const el = document.querySelector("#bilgi-satiri"), al = (ad) => el.querySelector(`[data-bs="${ad}"]`).textContent;
    return { gizli: getComputedStyle(el).display === "none", metin: el.textContent, ad: al("ad"), a: al("a"), y: al("y"), d: al("d"), k: al("k"),
             degisim: al("degisim"), hacim: al("hacim"), mum: el.dataset.mum, degisimYon: el.dataset.degisim };
  });
  // Bağımsız beklenen: mumun kendisinden, eksenlerin biçimleyicisiyle.
  const beklenen = (j) => s.calistir((j) => {
    const m = durum.mumlar[j], onceki = j > 0 ? durum.mumlar[j - 1][4] : m[1], f = (v) => mumSerisi.priceFormatter().format(v);
    const yuzde = ((m[4] - onceki) / onceki) * 100;
    return { ad: `${durum.parite} · ${durum.zd}`, a: f(m[1]), y: f(m[2]), d: f(m[3]), k: f(m[4]),
             degisim: (yuzde > 0 ? "+" : yuzde < 0 ? "−" : "") + Math.abs(yuzde).toFixed(2) + "%",
             hacim: hacimSerisi.priceFormatter().format(m[5]), mum: m[4] >= m[1] ? "yukari" : "asagi", degisimYon: yuzde >= 0 ? "yukari" : "asagi" };
  }, j);
  const ayni = async (j, aciklama) => {
    const v = await satir(), b = await beklenen(j);
    t.dogru(!v.gizli && Object.keys(b).every((ad) => v[ad] === b[ad]), `${aciklama} (beklenen ${JSON.stringify(b)}, gelen ${JSON.stringify(v)})`);
  };
  const mumX = (j) => s.calistir((j) => document.querySelector("#grafik").getBoundingClientRect().left + diziX(j), j);
  const disari = async () => { await s.fare("mouseMoved", 700, 20); await s.kare(); };
  const uzerine = async (j, oranY = 0.5) => { await s.fare("mouseMoved", await mumX(j), g.y + g.h * oranY); await s.kare(); };

  // ─── Fare grafikte değilken son açık mum ───────────────────────────────────
  await disari();
  await ayni(i0, "fare grafikte değilken son açık mum");
  let v = await satir();
  t.dogru(/^BTCUSDT · 4hA.+Y.+D.+K.+%Hacim.+$/.test(v.metin), `satırın düzeni: ad, A, Y, D, K, değişim, hacim (${v.metin})`);
  t.dogru(/^[+−]?\d+\.\d\d%$/.test(v.degisim), `değişim yüzde olarak (${v.degisim})`);

  // ─── Farenin üstündeki mum ─────────────────────────────────────────────────
  for (const fark of [40, 41, 97, 3]) {
    await uzerine(i0 - fark);
    await ayni(i0 - fark, `fare ${fark} mum gerideki mumun üstünde: değerler o mumun`);
  }
  // Yükselen ve düşen mumda renk.
  const yonler = await s.calistir((i0) => {
    const m = durum.mumlar; let yukari = null, asagi = null;
    for (let j = i0 - 5; j > i0 - 80 && (yukari == null || asagi == null); j--) {
      if (m[j][4] > m[j][1] && yukari == null) yukari = j;
      if (m[j][4] < m[j][1] && asagi == null) asagi = j;
    }
    return { yukari, asagi };
  }, i0);
  const kapanisRengi = () => s.calistir(() => [document.querySelector("#bilgi-satiri").dataset.mum, getComputedStyle(document.querySelector('#bilgi-satiri [data-bs="k"]')).color]);
  await uzerine(yonler.yukari);
  t.esit(await kapanisRengi(), ["yukari", "rgb(8, 153, 129)"], "yükselen mum: fiyatlar yeşil");
  await uzerine(yonler.asagi);
  t.esit(await kapanisRengi(), ["asagi", "rgb(242, 54, 69)"], "düşen mum: fiyatlar kırmızı");

  // ─── DOM'a yalnızca metin değişince yazılır ────────────────────────────────
  await uzerine(i0 - 30);
  const x30 = await mumX(i0 - 30);
  await s.calistir(() => {
    const el = document.querySelector("#bilgi-satiri"), once = bsDurum.yazimSayisi;
    let degisim = 0;
    const izleyici = new MutationObserver((l) => { degisim += l.length; });
    izleyici.observe(el, { subtree: true, childList: true, characterData: true, attributes: true });
    window.__bsBitir = () => { degisim += izleyici.takeRecords().length; izleyici.disconnect(); return { degisim, yazim: bsDurum.yazimSayisi - once }; };
  });
  for (let k = 0; k < 12; k++) await s.fare("mouseMoved", x30 + (k % 3) - 1, g.y + 180 + k * 25);
  await s.kare();
  t.esit(await s.calistir(() => window.__bsBitir()), { degisim: 0, yazim: 0 }, "fare aynı mumun üstünde gezerken DOM'a hiç yazılmaz");
  // Komşu muma geçince yalnızca metni değişen alanlar yazılır (parite/zaman dilimi yazısı aynı düğüm olarak kalır).
  await s.calistir(() => { window.__bsOnce = { yazim: bsDurum.yazimSayisi, ad: document.querySelector('#bilgi-satiri [data-bs="ad"]').firstChild }; });
  await uzerine(i0 - 31);
  t.esit(await s.calistir(() => { const y = bsDurum.yazimSayisi - window.__bsOnce.yazim; return [y > 0 && y <= 7, document.querySelector('#bilgi-satiri [data-bs="ad"]').firstChild === window.__bsOnce.ad]; }),
    [true, true], "komşu muma geçince değişen alanlar yazılır, parite/zaman dilimi yazısına dokunulmaz");

  // ─── Replay: açılmamış mum görünmez ────────────────────────────────────────
  // Fare son açık mumun sağındaki boşlukta (gelecek mumların yeri): yine son açık mum.
  const adim = await s.calistir(() => diziX(1) - diziX(0));
  for (const ileri of [1, 3, 8]) {
    await s.fare("mouseMoved", (await mumX(i0)) + adim * ileri, g.y + g.h * 0.4);
    await s.kare();
    await ayni(i0, `fare son mumun ${ileri} mum sağında: son açık mum`);
  }
  // Satırdaki hiçbir değer sonraki (açılmamış) mumlardan gelmiyor: gelecekteki mumlar bozulunca satır değişmez.
  const onceMetin = (await satir()).metin;
  await s.calistir((i0) => {
    window.__bsYedek = durum.mumlar.slice(i0 + 1, i0 + 30).map((m) => m.slice());
    for (let j = i0 + 1; j < i0 + 30; j++) { const m = durum.mumlar[j]; m[1] = 111111; m[2] = 222222; m[3] = 99999; m[4] = 123456; m[5] = 987654321; }
    bsDurum.anahtar = null;
    bsYaz();
  }, i0);
  await s.fare("mouseMoved", (await mumX(i0)) + adim * 2, g.y + g.h * 0.3);
  await s.kare();
  v = await satir();
  t.esit(v.metin, onceMetin, "gelecekteki mumlar değişse de satır aynı (hesaba girmiyorlar)");
  t.dogru(!/111111|222222|99999\.|123456|987\.65M/.test(v.metin), "satırda açılmamış mumun hiçbir değeri yok");
  await s.calistir((i0) => { window.__bsYedek.forEach((m, k) => { m.forEach((d, a) => { durum.mumlar[i0 + 1 + k][a] = d; }); }); }, i0);
  // Yeni mum açılınca (fare dışarıda) satır yeni muma geçer.
  await disari();
  await s.tus("ArrowRight");
  await s.kare();
  t.esit(await s.calistir(() => durum.i), i0 + 1, "→ bir mum açtı");
  await ayni(i0 + 1, "yeni mum açılınca satır yeni açılan muma geçer");
  // Fare bir mumun üstündeyken yeni mum açılır: satır farenin altındaki (açılmış) mumu gösterir.
  await uzerine(i0 - 10);
  await s.tus("ArrowRight");
  await s.kare(3);
  await s.fare("mouseMoved", (await mumX(i0 - 10)) + 1, g.y + g.h * 0.5 + 1);
  await s.kare();
  await ayni(i0 - 10, "fare bir mumun üstündeyken yeni mum açılır: satır farenin altındaki mumda");

  // ─── Zaman dilimi ve parite ────────────────────────────────────────────────
  await disari();
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await veriBekle(s, "BTCUSDT", "1h");
  await disari();
  await ayni(await s.calistir(() => durum.i), "1h'e geçince son açık 1h mumu");
  t.esit((await satir()).ad, "BTCUSDT · 1h", "satırda parite ve zaman dilimi");
  await sec(s, "#parite", "ETHUSDT");
  await veriBekle(s, "ETHUSDT", "1h");
  await disari();
  await ayni(await s.calistir(() => durum.i), "ETHUSDT'ye geçince onun son açık mumu");
  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "1h");
  await s.ogeyeTikla('#zd-secici input[value="4h"]');
  await veriBekle(s, "BTCUSDT", "4h");

  // ─── İşlem kartı ve çizim çubuğuyla çakışmaz; fareyi geçirir ───────────────
  const kesisiyor = (a, b) => s.calistir((a, b) => {
    const A = document.querySelector(a).getBoundingClientRect(), B = document.querySelector(b).getBoundingClientRect();
    return A.width > 0 && B.width > 0 && A.left < B.right && B.left < A.right && A.top < B.bottom && B.top < A.bottom;
  }, a, b);
  const acikMi = (secici) => s.calistir((sc) => document.querySelector(sc).getBoundingClientRect().width > 0, secici);
  await s.calistir(() => document.activeElement.blur()); // odak parite seçicisinde kalmasın (kısayol orada çalışmaz)
  await s.tus("l");
  await s.tikla(await mumX(await s.calistir(() => durum.i)), g.y + g.h * 0.75);
  await s.kare(3);
  t.esit([await acikMi("#islem-karti"), await acikMi("#cizim-cubugu")], [true, true], "Long kondu: işlem kartı ve çizim çubuğu görünür");
  t.esit([await kesisiyor("#bilgi-satiri", "#islem-karti"), await kesisiyor("#bilgi-satiri", "#cizim-cubugu")], [false, false],
    "bilgi satırı işlem kartıyla ve çizim çubuğuyla çakışmıyor (ikisi de satırın altında)");
  t.esit(await s.calistir(() => getComputedStyle(document.querySelector('#bilgi-satiri [data-bs="ad"]')).color), "rgb(19, 23, 34)", "açık temada yazı koyu renk");
  await s.ekranGoruntusu(t.cikti("bilgi-satiri-acik.png"));
  await s.boyut(900, 700);
  await s.kare(4);
  t.esit([await acikMi("#islem-karti"), await acikMi("#cizim-cubugu")], [true, true], "dar ekranda da kart ve çubuk görünür");
  t.esit([await kesisiyor("#bilgi-satiri", "#islem-karti"), await kesisiyor("#bilgi-satiri", "#cizim-cubugu"), await kesisiyor("#islem-karti", "#cizim-cubugu")], [false, false, false],
    "dar ekranda (900 px) satır, kart ve çubuk birbirine değmiyor");
  await s.boyut(420, 700);
  await s.kare(4);
  t.dogru(await s.calistir(() => document.querySelector("#bilgi-satiri").getBoundingClientRect().right <= document.querySelector("#grafik").getBoundingClientRect().right - 56),
    "çok dar ekranda satır fiyat eksenine taşmıyor (sondan kesilir)");
  await s.boyut(1400, 900);
  await s.kare(4);
  const b = await s.kutu("#bilgi-satiri");
  t.esit(await s.calistir((x, y) => document.elementFromPoint(x, y)?.closest("#bilgi-satiri, #grafik")?.id, b.ox, b.oy), "grafik", "satır fareyi geçirir (altındaki grafik tutulur)");

  // ─── Koyu tema ─────────────────────────────────────────────────────────────
  await s.tema(true);
  await s.kare(4);
  t.esit(await s.calistir(() => getComputedStyle(document.querySelector('#bilgi-satiri [data-bs="ad"]')).color), "rgb(209, 212, 220)", "koyu temada yazı açık renk");
  await s.ekranGoruntusu(t.cikti("bilgi-satiri-koyu.png"));
  await s.tema(false);

  t.esit(s.hatalar, [], "sayfada hata yok");
};
