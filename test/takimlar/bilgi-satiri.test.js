"use strict";

// Bilgi satırı (Masa: grafiğin üstündeki ikinci satır): farenin üstündeki mumun değerleri, fare grafikte değilken
// son açık mum; replay'de açılmamış mum hiçbir yoldan görünmez; DOM'a yalnızca metin değişince yazılır; sayılar
// Türkçe biçimde; satır grafiğin dışında (üstüne binmez), çizim seçilince yerini çizimin ayarları alır; açık ve
// koyu tema.
const { DEPO, replayKonumu, ac, veriBekle, sec } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  await s.tema(false);
  await s.kare(3);
  const g = await s.kutu("#grafik");
  const i0 = await s.calistir(() => durum.i);
  const satir = () => s.calistir(() => {
    const el = document.querySelector("#bilgi-satiri"), al = (ad) => el.querySelector(`[data-bs="${ad}"]`).textContent;
    return { gizli: getComputedStyle(el).display === "none", metin: el.textContent, ad: al("ad"), zd: al("zd"), a: al("a"), y: al("y"), d: al("d"), k: al("k"),
             degisim: al("degisim"), hacim: al("hacim"), degisimYon: el.dataset.degisim };
  });
  // Bağımsız beklenen: mumun kendisinden, Türkçe biçimle (46.615,99; −%0,78; 4,44 B).
  const beklenen = (j) => s.calistir((j) => {
    const m = durum.mumlar[j], onceki = j > 0 ? durum.mumlar[j - 1][4] : m[1];
    const f = (v) => v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const yuzde = ((m[4] - onceki) / onceki) * 100, h = m[5], k2 = (v) => v.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
    return { ad: durum.parite, zd: durum.zd, a: f(m[1]), y: f(m[2]), d: f(m[3]), k: f(m[4]),
             degisim: (yuzde > 0 ? "+" : yuzde < 0 ? "−" : "") + "%" + f(Math.abs(yuzde)),
             hacim: h >= 1e6 ? k2(h / 1e6) + " Mn" : h >= 1e3 ? k2(h / 1e3) + " B" : k2(h), degisimYon: yuzde >= 0 ? "yukari" : "asagi" };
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
  t.dogru(/^BTCUSDT4hAçılış.+Yüksek.+Düşük.+Kapanış.+Değişim.*%.+Hacim.+$/.test(v.metin), `satırın düzeni: ad, Açılış, Yüksek, Düşük, Kapanış, Değişim, Hacim (${v.metin})`);
  t.dogru(/^[+−]?%\d+,\d\d$/.test(v.degisim), `değişim Türkçe yüzde biçiminde (${v.degisim})`);
  t.dogru(/^\d{1,3}(\.\d{3})*,\d\d$/.test(v.k), `fiyat Türkçe biçimde, binlik ayraçlı (${v.k})`);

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
  // Renk yalnızca değişimde (kâr/zarar dili): yükselişte --m-kazanc, düşüşte --m-zarar; fiyatlar ana yazı renginde.
  const masa = (ad) => s.calistir((ad) => { const e = document.createElement("i"); e.style.color = `var(--m-${ad})`; document.body.append(e); const r = getComputedStyle(e).color; e.remove(); return r; }, ad);
  const renkler = () => s.calistir(() => [document.querySelector("#bilgi-satiri").dataset.degisim, getComputedStyle(document.querySelector('#bilgi-satiri [data-bs="degisim"]')).color,
    getComputedStyle(document.querySelector('#bilgi-satiri [data-bs="k"]')).color]);
  const yuzdeYonu = async (j) => s.calistir((j) => durum.mumlar[j][4] >= durum.mumlar[j - 1][4] ? "yukari" : "asagi", j);
  for (const j of [yonler.yukari, yonler.asagi]) {
    await uzerine(j);
    const yon = await yuzdeYonu(j);
    t.esit(await renkler(), [yon, await masa(yon === "yukari" ? "kazanc" : "zarar"), await masa("yazi")], `değişim ${yon === "yukari" ? "artıda kazanç" : "eksi zarar"} renginde, fiyat ana yazı renginde`);
  }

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
  t.dogru(!/111\.111|222\.222|99\.999,00|123\.456|987,65 Mn/.test(v.metin), "satırda açılmamış mumun hiçbir değeri yok");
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
  t.esit([(await satir()).ad, (await satir()).zd], ["BTCUSDT", "1h"], "satırda parite ve zaman dilimi");
  await sec(s, "#parite", "ETHUSDT");
  await veriBekle(s, "ETHUSDT", "1h");
  await disari();
  await ayni(await s.calistir(() => durum.i), "ETHUSDT'ye geçince onun son açık mumu");
  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "1h");
  await s.ogeyeTikla('#zd-secici input[value="4h"]');
  await veriBekle(s, "BTCUSDT", "4h");

  // ─── Grafiğin dışında; çizim seçilince yerini ayarlar alır ────────────────
  const kutuOf = (sc) => s.calistir((sc) => { const r = document.querySelector(sc).getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sc);
  const kesisir = (A, B) => A.w > 0 && B.w > 0 && A.x < B.r && B.x < A.r && A.y < B.b && B.y < A.b;
  for (const [w, h] of [[1400, 900], [900, 700], [420, 700]]) {
    await s.boyut(w, h);
    await s.kare(4);
    const sat = await kutuOf("#satir"), gr = await kutuOf("#grafik"), bs = await kutuOf("#bilgi-satiri");
    t.dogru(!kesisir(sat, gr) && sat.b <= gr.y + 0.5, `${w}×${h}: satır grafiğin üstünde, grafikle kesişmiyor`);
    t.dogru(bs.r <= sat.r + 0.5 && bs.h <= sat.h, `${w}×${h}: değerler satırın içinde kalır (taşan sondan kesilir)`);
  }
  await s.boyut(1400, 900);
  await s.kare(4);
  await s.calistir(() => document.activeElement.blur()); // odak parite seçicisinde kalmasın (kısayol orada çalışmaz)
  await s.tus("l");
  await s.tikla(await mumX(await s.calistir(() => durum.i)), g.y + g.h * 0.75);
  await s.kare(3);
  const gorunurMu = (sc) => s.calistir((sc) => { const e = document.querySelector(sc); return !!e && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0; }, sc);
  t.esit([await gorunurMu("#cizim-ayar"), await gorunurMu("#bilgi-satiri")], [true, false], "Long kondu (seçili): satırda çizimin ayarları, bilgi satırı gizli");
  t.dogru(!kesisir(await kutuOf("#cizim-ayar"), await kutuOf("#grafik")), "çizimin ayarları da grafiğin dışında");
  await s.tus("Escape");
  await s.kare(2);
  t.esit([await gorunurMu("#cizim-ayar"), await gorunurMu("#bilgi-satiri")], [false, true], "seçim bırakılınca bilgi satırı geri gelir");
  t.esit(await s.calistir(() => getComputedStyle(document.querySelector('#bilgi-satiri [data-bs="ad"]')).color), await masa("yazi"), "açık temada yazı Masa'nın ana yazı rengi (koyu)");
  t.dogru(((c) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 < 0.3)((await masa("yazi")).match(/[0-9]+/g).map(Number)), "açık temada ana yazı koyu");
  await s.ekranGoruntusu(t.cikti("bilgi-satiri-acik.png"));

  // ─── Koyu tema ─────────────────────────────────────────────────────────────
  await s.tema(true);
  await s.kare(4);
  t.esit(await s.calistir(() => getComputedStyle(document.querySelector('#bilgi-satiri [data-bs="ad"]')).color), await masa("yazi"), "koyu temada yazı Masa ana yazı rengi");
  await s.ekranGoruntusu(t.cikti("bilgi-satiri-koyu.png"));
  await s.tema(false);

  t.esit(s.hatalar, [], "sayfada hata yok");
};
