"use strict";

// Sabit aralık hacim profili çizim aracı (js/cizim/araclar/hacim-araligi.js): fareyle çizme (iki tık, sürükle-bırak),
// değerler bağımsız hacimProfili hesabıyla aynı, replay'de sızıntı yok (sağ ucu gelecekte olan aralık replay saatinde
// kesilir, mum açıldıkça büyür), uçlardan ve gövdeden taşıma, zaman dilimi değişince aynı zaman aralığı, silme,
// yenileme, stil ve ayar penceresi, fiyat ölçeği, görünüş (açık ve koyu tema).
const { DEPO, SAAT, replayKonumu, ac, yenile, veriBekle, yer, depoOku, degerYaz, cizimListesi } = require("./_yardimci");

const S4 = 14400;
const ALANLAR = ["mumSayisi", "alt", "ust", "adim", "satirSayisi", "hacim", "pocSatir", "poc", "vaAltSatir", "vaUstSatir", "vah", "val", "vaHacim", "toplam", "alis", "satis"];
const sec = (p) => Object.fromEntries(ALANLAR.map((a) => [a, p?.[a]]));
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const P = ".ha-pencere";

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  // Renkler Masa'dan (Tur 7): alış --m-gosterge-1, satış --m-gosterge-2, POC --m-uyari. Açık temada okunur.
  await s.tema(false);
  await s.kare(3);
  const HR = await s.calistir(() => ({ alis: masaRengi("gosterge-1"), satis: masaRengi("gosterge-2"), poc: masaRengi("uyari") }));
  t.esit(HR, { alis: "#2a6fd6", satis: "#7b4cc4", poc: "#c25a00" }, "açık temada hacim profili renkleri Masa değişkenlerinden");
  const i0 = await s.calistir(() => durum.i);
  let saat = SAAT;      // replay saati: testte bağımsız tutulur (her "sonraki mum"da bir mum süresi artar)
  t.esit(await s.calistir(() => [replaySaati(), durum.replay, durum.zd]), [saat, true, "4h"], "sahne: 4h, replay açık, saat 10.01.2024 00:00");

  // ─── Yardımcılar ───────────────────────────────────────────────────────────
  const liste = () => cizimListesi(s);
  const hal = () => s.calistir(() => ({ secili: cizim.secili, arac: cizim.arac, yapim: !!cizim.yapim, surukle: !!cizim.surukle }));
  const stil = (id) => s.calistir((id) => JSON.parse(JSON.stringify(cizimStili(cizim.depo.BTCUSDT.find((x) => x.id === id)))), id);
  const cizimi = (id) => s.calistir((id) => JSON.parse(JSON.stringify(cizim.depo.BTCUSDT.find((x) => x.id === id) ?? null)), id);
  // Çizimin sayfadaki son profili (diziler düz diziye çevrilir).
  const sonuc = (id) => s.calistir((id) => {
    const o = haSonuc(cizim.depo.BTCUSDT.find((x) => x.id === id)), p = o.profil;
    return { t0: o.t0, t1: o.t1, zd: o.zd, bekliyor: o.bekliyor, hesap: haHesapSayisi, profil: { ...p, toplam: [...p.toplam], alis: [...p.alis], satis: [...p.satis] } };
  }, id);
  // İnce dilimin (15m) verisi gelene kadar bekler.
  const hazir = (id) => s.bekleKosul((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id);
    if (!c) return false;
    const o = haSonuc(c);
    return !o.bekliyor && o.zd === "15m";
  }, { ad: "15m verisiyle profil", sure: 20000 }, id);
  // Bağımsız hesap: verilen dilimin mumlarından açılışı ≥ t0 ve kapanışı ≤ t1 olanlar elle süzülür (sayfadaki ikili
  // aramadan, replay kesmesinden ve önbellekten bağımsız), sonra saf hacimProfili.
  const bagimsiz = (zd, t0, t1, secenek = { satir: 24, degerAlani: 0.7 }) => s.calistir((zd, t0, t1, secenek) => {
    const sure = ZD[zd], m = window.VERI[`${durum.parite}_${zd}`].filter((x) => x[0] >= t0 && x[0] + sure <= t1);
    const p = hacimProfili(m, 0, m.length - 1, secenek);
    return { ...p, toplam: [...p.toplam], alis: [...p.alis], satis: [...p.satis] };
  }, zd, t0, t1, secenek);
  // Çizimin profili, aralığının replay saatine kadar KAPANMIŞ 15m mumlarından bağımsız hesaplananla aynı mı.
  const ayni = async (id, ad, secenek) => {
    const d = await sonuc(id);
    t.dogru(d.profil.satirSayisi > 0, `${ad}: profil var`);
    t.esit(sec(d.profil), sec(await bagimsiz("15m", d.t0, Math.min(d.t1, saat), secenek)), `${ad}: değerler bağımsız hacimProfili hesabıyla aynı`);
    return d;
  };
  // Çizimin ekrandaki kutusu ve tutamakları (sayfa pikseli).
  const kutu = (id) => s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id), k = haKutu(c), r = document.querySelector("#grafik").getBoundingClientRect();
    return k && { sol: r.left + k.sol, sag: r.left + k.sag, ust: r.top + k.ust, alt: r.top + k.alt, ox: Math.round(r.left + (k.sol + k.sag) / 2), oy: Math.round(r.top + (k.ust + k.alt) / 2) };
  }, id);
  const tutamaklar = (id) => s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id), r = document.querySelector("#grafik").getBoundingClientRect();
    return tutamakKonumlari(c).map((h) => ({ x: Math.round(r.left + h.x), y: Math.round(r.top + h.y), ti: h.ti, pi: h.pi }));
  }, id);
  // Bir anın ekrandaki x'i (sayfa pikseli), bağımsız: anı içeren mumun ortası − yarım mum + mum içindeki oran.
  const zamanX = (zaman) => s.calistir((zaman) => {
    const m = durum.mumlar, sure = ZD[durum.zd], r = document.querySelector("#grafik").getBoundingClientRect();
    let j = 0;
    for (let k = 0; k < m.length && m[k][0] <= zaman; k++) j = k;
    const adim = diziX(j + 1) - diziX(j);
    return r.left + diziX(j) - adim / 2 + Math.min(1, (zaman - m[j][0]) / sure) * adim;
  }, zaman);
  // Çizimi kaydeden sahte bir tuvale çizdirir: dolgular, çizgiler, yazılar (grafik pikseli).
  const cizdir = (id, secili = false) => s.calistir((id, secili) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id), k = { dolgular: [], cizgiler: [], yazilar: [] };
    let desen = [], yol = [];
    const o = { strokeStyle: null, fillStyle: null, lineWidth: 1, globalAlpha: 1, font: "", textAlign: "left", textBaseline: "alphabetic" };
    const ctx = new Proxy(o, {
      get(o, ad) {
        if (ad in o) return o[ad];
        if (ad === "setLineDash") return (d) => { desen = d; };
        if (ad === "beginPath") return () => { yol = []; };
        if (ad === "moveTo" || ad === "lineTo") return (x, y) => { yol.push([x, y]); };
        if (ad === "stroke") return () => { for (let n = 0; n + 1 < yol.length; n += 2) k.cizgiler.push({ renk: o.strokeStyle, kalinlik: o.lineWidth, desen: desen.join(" "), x1: yol[n][0], y1: yol[n][1], x2: yol[n + 1][0], y2: yol[n + 1][1] }); };
        if (ad === "fillRect") return (x, y, w, h) => { k.dolgular.push({ renk: o.fillStyle, x, y, w, h }); };
        if (ad === "fillText") return (yazi, x, y) => { k.yazilar.push({ yazi, x, y, renk: o.fillStyle, hiza: o.textAlign, taban: o.textBaseline }); };
        if (ad === "measureText") return (m) => ({ width: m.length * 6 });
        return () => {};
      },
      set(o, ad, v) { o[ad] = v; return true; },
    });
    const g = document.querySelector("#grafik");
    k.genislik = grafik.timeScale().width();
    cizim.turler["hacim-araligi"].ciz(ctx, c, { width: k.genislik, height: g.clientHeight }, secili, cizimStili(c));
    k.kutu = haKutu(c);
    k.kutu = k.kutu && { sol: k.kutu.sol, sag: k.kutu.sag, ust: k.kutu.ust, alt: k.kutu.alt };
    k.yatay = k.cizgiler.filter((x) => x.y1 === x.y2);
    return k;
  }, id, secili);
  const fiyatY = (fiyat) => s.calistir((f) => mumSerisi.priceToCoordinate(f), fiyat);
  const fiyatYazi = (fiyat) => s.calistir((f) => mumSerisi.priceFormatter().format(f), fiyat);
  const eksen = () => s.calistir(() => cizimKatmani.priceAxisViews().map((e) => [e.text(), e.backColor()]));
  const olcek = () => s.calistir(() => [mumSerisi.coordinateToPrice(100), mumSerisi.coordinateToPrice(600)]);
  const cubuk = () => s.calistir(() => {
    const el = document.querySelector("#cizim-ayar");
    if (!document.querySelector("#satir").classList.contains("secili")) return null;
    return [el.querySelector(".cubuk-ad").textContent, [...el.querySelectorAll("[data-stil-alan]")].map((x) => `${x.dataset.stilAlan}:${x.dataset.stilTip}`), [...el.querySelectorAll("[data-cubuk]:not([data-cubuk=birak])")].map((x) => x.dataset.cubuk)];
  });
  const pencere = () => s.calistir((P) => {
    const el = document.querySelector(P);
    return el ? { baslik: el.querySelector(".bl-pencere-ad").textContent, hedef: el.dataset.haHedef, bilgi: el.querySelector(".hp-pencere-bilgi").textContent } : null;
  }, P);
  const tik = async (alan) => { await s.ogeyeTikla(`${P} [data-ha="${alan}"]`); await s.kare(2); };
  const kapat = async () => { await s.tus("Escape"); await s.kare(2); };

  // ─── Araç düğmesi ──────────────────────────────────────────────────────────
  t.esit(await s.calistir(() => { const b = document.querySelector('#arac-menu-olcum [data-arac="hacim-araligi"]'); return [b.dataset.ipucu, b.querySelector(".arac-satir-tus")?.textContent, b.getAttribute("aria-keyshortcuts"), !!b.querySelector("svg")]; }),
    ["Hacim profili (sabit aralık)", "H", "H", true], "Ölçüm ve hacim menüsünde satırı: ad, kısayol H, simge");
  t.esit(await s.calistir(() => [haHesapSayisi, window.VERI.BTCUSDT_15m === undefined]), [0, true], "çizim yokken hesap yok, ince veri istenmedi");
  const olcekOnce = await olcek();

  // ─── İki tıkla çizme ───────────────────────────────────────────────────────
  await s.ogeyeTikla('#araclar [data-arac="hacim-araligi"]');
  t.esit((await hal()).arac, "hacim-araligi", "araç düğmesiyle seçilir");
  let a = await yer(s, i0 - 60, 0.3), b = await yer(s, i0 - 45, 0.6);
  await s.tikla(a.x, a.y);
  t.esit((await hal()).yapim, true, "ilk tık: çizim başladı, ikinci tık bekleniyor");
  await s.fare("mouseMoved", (a.x + b.x) / 2, b.y);
  await s.kare(2);
  await s.tikla(b.x, b.y);
  await s.kare(2);
  let l = await liste();
  const A1 = l[0];
  t.esit([l.length, A1.tur, A1.n.map((n) => n.t), A1.sure, A1.stil ?? null], [1, "hacim-araligi", [a.t, b.t], S4, null], "iki tıkla çizildi: iki mumun zamanı, sağdaki mumun süresi (4h); kendi stili yok");
  t.esit([(await hal()).secili, (await hal()).arac], [A1.id, "imlec"], "çizim seçili, imlece dönüldü");
  t.esit((await depoOku(s, DEPO.cizim)).BTCUSDT, l, "depoya kaydedildi (sure ile)");
  t.esit(await cubuk(), ["Hacim profili", ["renk:dolgu", "poc:renk", "uzat:anahtar"], ["kopyala", "kilit", "sira", "ayar", "sil"]], "hacim profilinin stil kontrolleri ve çizim düğmeleri");
  await hazir(A1.id);
  let d = await ayni(A1.id, "iki tıkla");
  t.esit([d.t0, d.t1, d.zd, d.profil.mumSayisi], [a.t, b.t + S4, "15m", 16 * 16], "aralık: soldaki mumun açılışından sağdaki mumun kapanışına; 16 mum = 256 adet 15m mumu");
  t.dogru(d.profil.val < d.profil.poc && d.profil.poc < d.profil.vah, "VAL < POC < VAH");
  t.esit(await olcek(), olcekOnce, "profil otomatik fiyat ölçeğini değiştirmez");

  // Çizim: kutu seçilen mumları tam kaplar; çubuklar sol kenardan sağa; POC düz, VAH/VAL kesikli; etiketler.
  {
    const k = await kutu(A1.id), g = await s.kutu("#grafik");
    t.dogru(Math.abs(k.sol - await zamanX(d.t0)) <= 1 && Math.abs(k.sag - await zamanX(d.t1)) <= 1, `kutu ilk mumun sol kenarından son mumun sağ kenarına (${k.sol.toFixed(1)}–${k.sag.toFixed(1)})`);
    t.dogru(Math.abs(k.ust - g.y - await fiyatY(d.profil.ust)) <= 1 && Math.abs(k.alt - g.y - await fiyatY(d.profil.alt)) <= 1, "kutunun yüksekliği profilin fiyat aralığı");
    const c = await cizdir(A1.id), w = c.kutu.sag - c.kutu.sol, p = d.profil;
    const cubuklar = c.dolgular.slice(1);
    t.esit([c.dolgular[0].renk, c.dolgular[0].x, c.dolgular[0].w], [rgba(HR.alis, 0.05), c.kutu.sol, w], "aralığın soluk zemini");
    const dolu = p.toplam.filter((v) => v > 0).length;
    t.esit(cubuklar.length, 2 * dolu, "hacmi olan her satır için alış ve satış çubuğu");
    t.dogru(cubuklar.every((x) => x.x >= c.kutu.sol && x.x + x.w <= c.kutu.sol + w * 0.7 + 1e-6 && x.y >= c.kutu.ust - 1 && x.y + x.h <= c.kutu.alt + 1), "çubuklar kutunun içinde, en uzunu genişliğin %70'i");
    const yy = { poc: await fiyatY(p.poc), vah: await fiyatY(p.vah), val: await fiyatY(p.val) };
    const pocCubuk = cubuklar.filter((x) => x.y <= yy.poc && x.y + x.h >= yy.poc);
    t.yakin(pocCubuk.reduce((n, x) => n + x.w, 0), w * 0.7, 1e-6, "POC satırının çubuğu en uzun: aralığın %70'i");
    t.yakin(pocCubuk[0].w / (w * 0.7), p.alis[p.pocSatir] / p.toplam[p.pocSatir], 1e-9, "çubuğun sol parçası alış hacmiyle orantılı");
    t.esit([pocCubuk[0].x, pocCubuk[0].renk, pocCubuk[1].renk], [c.kutu.sol, rgba(HR.alis, 0.4), rgba(HR.satis, 0.4)], "değer alanının içi belirgin: alış gösterge-1, satış gösterge-2; sol kenardan başlar");
    const renkler = new Set(cubuklar.map((x) => x.renk));
    t.dogru(renkler.has(rgba(HR.alis, 0.4 * 0.36)) && renkler.has(rgba(HR.satis, 0.4 * 0.36)), "değer alanının dışındaki satırlar soluk");
    const cizgi = (ad) => c.yatay.find((x) => Math.abs(x.y1 - yy[ad]) <= 1);
    t.esit(c.yatay.length, 3, "üç yatay çizgi");
    t.esit([cizgi("poc").renk, cizgi("poc").desen, cizgi("poc").kalinlik, cizgi("poc").x1, cizgi("poc").x2], [HR.poc, "", 1.5, c.kutu.sol, c.kutu.sag], "POC: düz, uyarı renginde, aralık boyunca");
    t.esit([cizgi("vah").renk, cizgi("vah").desen, cizgi("val").desen, cizgi("val").x1, cizgi("val").x2], [HR.alis, "6 4", "6 4", c.kutu.sol, c.kutu.sag], "VAH ve VAL: kesikli, aralık boyunca");
    const pocYazi = c.yazilar.find((x) => x.yazi.startsWith("POC"));
    t.esit([pocYazi.yazi, pocYazi.renk, pocYazi.hiza, pocYazi.x], [`POC ${await fiyatYazi(p.poc)}`, HR.poc, "left", c.kutu.sag + 5], "POC etiketi çizginin sağ ucunda, kendi renginde");
    const beklenenYazilar = [`POC ${await fiyatYazi(p.poc)}`, `VAH ${await fiyatYazi(p.vah)}`, `VAL ${await fiyatYazi(p.val)}`];
    t.dogru(c.yazilar.length >= 2 && c.yazilar.every((x) => beklenenYazilar.includes(x.yazi)), `etiketler: ${c.yazilar.map((x) => x.yazi).join(" | ")}`);
    const ys = c.yazilar.map((x) => x.y).sort((m, n) => m - n);
    t.dogru(ys.every((y, n) => n === 0 || y - ys[n - 1] >= 13), "etiketler üst üste binmez");
    // Seçiliyken iki kenar ve kalın POC.
    const cs = await cizdir(A1.id, true);
    t.esit([cs.cizgiler.filter((x) => x.x1 === x.x2).length, cs.yatay.find((x) => x.renk === HR.poc).kalinlik, cs.dolgular[0].renk], [2, 2, rgba(HR.alis, 0.09)], "seçiliyken iki kenar çizgisi, POC 2 px, zemin belirgin");
  }
  // Fiyat ekseni: yalnızca seçiliyken.
  const ekseniSeciliyken = await eksen();
  t.esit([ekseniSeciliyken.filter((e) => e[1] === HR.poc).map((e) => e[0]), ekseniSeciliyken.filter((e) => e[1] === HR.alis).map((e) => e[0])],
    [[await fiyatYazi(d.profil.poc)], [await fiyatYazi(d.profil.vah), await fiyatYazi(d.profil.val)]], "seçiliyken fiyat ekseninde etiketler: POC kırmızı, VAH ve VAL mavi");
  await s.tus("Escape");
  await s.kare(2);
  t.esit([(await hal()).secili, (await eksen()).length], [null, 0], "seçim kalkınca eksen etiketleri de kalkar");

  // Fare gezdirmek hesap yaptırmaz (önbellek).
  {
    const g = await s.kutu("#grafik"), h0 = (await sonuc(A1.id)).hesap;
    for (let k = 0; k < 30; k++) await s.fare("mouseMoved", g.x + 200 + 20 * k, g.y + 200 + 5 * k);
    await s.kare(3);
    t.esit((await sonuc(A1.id)).hesap, h0, "fare gezdirirken yeniden hesaplanmaz");
  }

  // ─── Sürükle-bırakla çizme (sağdan sola, büyük harf kısayol) ───────────────
  await s.tus("H");
  t.esit((await hal()).arac, "hacim-araligi", "H kısayolu aracı seçer");
  a = await yer(s, i0 - 25, 0.35); b = await yer(s, i0 - 38, 0.55);
  await s.surukle(a.x, a.y, b.x, b.y);
  await s.kare(2);
  l = await liste();
  const A2 = l[1];
  t.esit([l.length, A2.n.map((n) => n.t), A2.sure, (await hal()).arac], [2, [a.t, b.t], S4, "imlec"], "sürükle-bırakla çizildi (sağdan sola)");
  await hazir(A2.id);
  d = await ayni(A2.id, "sağdan sola");
  t.esit([d.t0, d.t1, d.profil.mumSayisi], [b.t, a.t + S4, 14 * 16], "noktaların sırası önemsiz: soldaki mumun açılışı – sağdaki mumun kapanışı");

  // ─── Replay: geleceği gizleme ──────────────────────────────────────────────
  // Sağ ucu gelecekte olan aralık: son açık mumdan 5 mum önce başlar, 6 mum sonra biter.
  await s.tus("h");
  a = await yer(s, i0 - 5, 0.3); b = await yer(s, i0 + 6, 0.5);
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  await s.kare(2);
  l = await liste();
  const A3 = l[2];
  t.esit([l.length, A3.n.map((n) => n.t)], [3, [saat - 6 * S4, saat + 5 * S4]], "sağ ucu gelecekte olan aralık çizildi");
  await hazir(A3.id);
  d = await ayni(A3.id, "sağ ucu gelecekte");
  t.esit([d.t0, d.t1, d.profil.mumSayisi], [saat - 6 * S4, saat + 6 * S4, 6 * 16], "aralık replay saatinde kesildi: yalnızca kapanmış 6 mum (96 adet 15m mumu)");
  t.esit(await s.calistir((t1) => window.VERI.BTCUSDT_15m.filter((x) => x[0] >= replaySaati() && x[0] < t1).length, d.t1), 6 * 16, "(kesilen kısımda veri var: 96 adet 15m mumu daha)");
  {
    const c = await cizdir(A3.id), g = await s.kutu("#grafik");
    t.dogru(Math.abs(c.kutu.sag + g.x - await zamanX(d.t1)) <= 1 && c.yatay.length === 3 && c.yatay.every((x) => x.x2 === c.kutu.sag), "kutu ve çizgiler aralığın (gelecekteki) sağ ucuna kadar: yalnızca zaman, fiyat değil");
  }
  // Replay saatinden sonra kapanan bütün mumların (her dilimde) hacmi ve fiyatı değiştirilir; önbellek bırakılıp
  // yeniden hesaplanınca sonuç değişmez.
  const gelecekBoz = (kat) => s.calistir((kat) => {
    const zaman = replaySaati();
    let n = 0;
    for (const [anahtar, m] of Object.entries(window.VERI)) {
      const sure = ZD[anahtar.split("_")[1]];
      for (const x of m) if (x[0] + sure > zaman) { x[5] *= kat; x[2] *= kat; n++; }
    }
    haBellek.clear();
    cizimKatmani.guncelle();
    return n;
  }, kat);
  const once = await sonuc(A3.id);
  const bozulan = await gelecekBoz(7);
  await s.kare(3);
  const sonra = await sonuc(A3.id);
  t.dogru(bozulan > 1000 && sonra.hesap > once.hesap, `gelecekteki ${bozulan} mum değiştirildi ve profil yeniden hesaplandı`);
  t.esit(sec(sonra.profil), sec(once.profil), "sızıntı yok: gelecekteki mumların hacmi ve fiyatı değişince profil değişmez");
  // Karşı kontrol: açılmış son 15m mumunun hacmi değişince profil değişir (test gerçekten ölçüyor).
  await s.calistir(() => { const m = window.VERI.BTCUSDT_15m, z = replaySaati(); const x = m.findLast((x) => x[0] + 900 <= z); x[5] *= 50; haBellek.clear(); });
  t.dogru((await sonuc(A3.id)).profil.hacim > once.profil.hacim, "karşı kontrol: açılmış son 15m mumunun hacmi değişince profil değişir");
  await s.calistir(() => { const m = window.VERI.BTCUSDT_15m, z = replaySaati(); const x = m.findLast((x) => x[0] + 900 <= z); x[5] /= 50; });
  await gelecekBoz(1 / 7);
  await s.kare(3);
  t.esit(sec((await sonuc(A3.id)).profil), sec(once.profil), "veri eski hâline döndü");

  // Tamamı gelecekte olan aralık: profil boş, yer tutan kutu; hata yok.
  await s.tus("h");
  a = await yer(s, i0 + 9, 0.2); b = await yer(s, i0 + 13, 0.3);
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  await s.kare(3);
  l = await liste();
  const A4 = l[3];
  d = await sonuc(A4.id);
  t.esit([l.length, d.profil.satirSayisi, d.profil.hacim, d.profil.poc], [4, 0, 0, null], "tamamı gelecekte olan aralık: profil boş");
  {
    const c = await cizdir(A4.id);
    t.esit([c.dolgular.length, c.yatay.length, c.cizgiler.length, c.yazilar.filter((x) => x.yazi !== "mum yok").length], [1, 0, 2, 0], "boş aralık: yalnızca yer tutan kutu (çubuk, çizgi, fiyat yok)");
  }

  // Sonraki mum: kesilmiş aralık bir mum (16 adet 15m mumu) büyür; boş aralık boş kalır.
  await s.tus("Escape");
  await s.tus("ArrowRight");
  saat += S4;
  await s.kare(3);
  t.esit(await s.calistir(() => [replaySaati(), durum.i]), [saat, i0 + 1], "sonraki mum açıldı");
  d = await ayni(A3.id, "yeni mumdan sonra");
  t.esit([d.profil.mumSayisi, d.profil.hacim > once.profil.hacim, (await sonuc(A4.id)).profil.satirSayisi], [7 * 16, true, 0], "mum açıldıkça profil büyür (7 mum); gelecekteki aralık hâlâ boş");
  t.esit(sec((await sonuc(A1.id)).profil), sec(await bagimsiz("15m", A1.n[0].t, A1.n[1].t + S4)), "geçmişteki aralık yeni mumdan etkilenmez");

  // ─── Taşıma: uçlardan ve gövdeden ──────────────────────────────────────────
  // Sağ uç: 5 mum sola.
  let h = await tutamaklar(A1.id);
  t.esit([h.length, h.map((x) => x.pi)], [2, [null, null]], "iki tutamak, yalnızca zamanı taşır");
  let hedef = await yer(s, i0 - 50, 0.5);
  await s.surukle(h[1].x, h[1].y, hedef.x, h[1].y + 40);
  await s.kare(2);
  let c1 = await cizimi(A1.id);
  t.esit([c1.n.map((n) => n.t), c1.n.map((n) => n.p), c1.sure, (await hal()).secili], [[A1.n[0].t, hedef.t], A1.n.map((n) => n.p), S4, A1.id], "sağ tutamak sağ ucu taşır (yalnızca zaman); çizim seçilir");
  d = await ayni(A1.id, "sağ uç taşındı");
  t.esit([d.t1, d.profil.mumSayisi], [hedef.t + S4, 11 * 16], "aralık küçüldü: 11 mum");
  t.esit((await depoOku(s, DEPO.cizim)).BTCUSDT[0].n[1].t, hedef.t, "taşıma kaydedildi");
  // Sol uç, sağ ucun ötesine: uçlar yer değiştirir, aralık yine geçerli.
  h = await tutamaklar(A1.id);
  hedef = await yer(s, i0 - 46, 0.5);
  await s.surukle(h[0].x, h[0].y, hedef.x, h[0].y);
  await s.kare(2);
  c1 = await cizimi(A1.id);
  d = await ayni(A1.id, "sol uç sağ ucun ötesine");
  t.esit([c1.n.map((n) => n.t), d.t0, d.t1, d.profil.mumSayisi], [[hedef.t, A1.n[0].t + 10 * S4], A1.n[0].t + 10 * S4, hedef.t + S4, 5 * 16], "uçlar çaprazlanınca soldaki = küçük zaman; 5 mum");
  // Kenardan (tutamağın dışından) tutmak da o ucu taşır.
  let k1 = await kutu(A1.id);
  hedef = await yer(s, i0 - 60, 0.5);
  await s.surukle(k1.sol + 1, k1.ust + 15, hedef.x, k1.ust + 15);
  await s.kare(2);
  c1 = await cizimi(A1.id);
  t.esit([Math.min(...c1.n.map((n) => n.t)), Math.max(...c1.n.map((n) => n.t))], [hedef.t, A1.n[0].t + 14 * S4], "sol kenardan tutup sürüklemek sol ucu taşır");
  // Gövdeden: bütün aralık 4 mum sola kayar.
  k1 = await kutu(A1.id);
  const onceN = c1.n.map((n) => n.t);
  const adim = await s.calistir(() => diziX(1) - diziX(0));
  await s.surukle(k1.ox, k1.oy, k1.ox - 4 * adim, k1.oy - 30);
  await s.kare(2);
  c1 = await cizimi(A1.id);
  d = await ayni(A1.id, "gövdeden kaydırıldı");
  t.esit([c1.n.map((n) => n.t), d.profil.mumSayisi], [onceN.map((x) => x - 4 * S4), 15 * 16], "gövdeden sürüklemek bütün aralığı kaydırır (4 mum sola); mum sayısı aynı");
  t.esit(await hal(), { secili: A1.id, arac: "imlec", yapim: false, surukle: false }, "sürükleme bitti");

  // ─── Zaman dilimi ──────────────────────────────────────────────────────────
  const zdSec = async (zd) => {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await veriBekle(s, "BTCUSDT", zd);
    await s.calistir(() => document.activeElement.blur());
    await s.kare(3);
  };
  const dort = { A1: await sonuc(A1.id), A2: await sonuc(A2.id), A3: await sonuc(A3.id) };
  for (const zd of ["1h", "1D", "15m"]) {
    await zdSec(zd);
    for (const [ad, c] of [["A1", A1], ["A2", A2]]) {
      d = await sonuc(c.id);
      t.esit([d.t0, d.t1, d.zd, sec(d.profil)], [dort[ad].t0, dort[ad].t1, "15m", sec(dort[ad].profil)], `${zd}: ${ad} aynı zaman aralığında, profil aynı`);
      const k = await kutu(c.id), x0 = await zamanX(d.t0), x1 = await zamanX(d.t1);
      t.dogru(Math.abs(k.sol - x0) <= 1 && Math.abs(k.sag - x1) <= 2 && k.sag > k.sol, `${zd}: ${ad} kutusu aynı zamanların üstünde (${k.sol.toFixed(0)}–${k.sag.toFixed(0)}, beklenen ${x0.toFixed(0)}–${x1.toFixed(0)})`);
    }
    const simdi = await s.calistir(() => replaySaati());
    d = await sonuc(A3.id);
    t.esit([d.t0, d.t1, sec(d.profil)], [dort.A3.t0, dort.A3.t1, sec(await bagimsiz("15m", d.t0, simdi))], `${zd}: sağ ucu gelecekte olan aralık yine replay saatinde kesilir`);
    t.dogru(simdi <= saat, `${zd}: replay saati ileri gitmedi (${simdi})`);
  }
  // Kaba dilime (1D) geçince replay saati o dilimin son kapanmış mumuna iner: 10.01 04:00 → 10.01 00:00.
  saat = await s.calistir(() => replaySaati());
  t.esit(saat, SAAT, "1D'den dönünce replay saati günün başında");
  // 1h'te sağ uç taşınır: sağdaki mum artık 1h mumudur (sure 3600); 4h'e dönünce aralık aynı kalır.
  await zdSec("1h");
  h = await tutamaklar(A2.id);
  const g1 = await s.kutu("#grafik");
  t.dogru(h.every((x) => x.x > g1.x && x.x < g1.x + g1.w - 80), `1h: tutamaklar ekranda (${h.map((x) => x.x)})`);
  const sagTutamak = h[0].x > h[1].x ? h[0] : h[1];
  const adim1 = await s.calistir(() => diziX(1) - diziX(0));
  await s.surukle(sagTutamak.x, sagTutamak.y, sagTutamak.x - 10 * adim1, sagTutamak.y);
  await s.kare(2);
  let c2 = await cizimi(A2.id);
  d = await ayni(A2.id, "1h'te sağ uç taşındı");
  t.esit([c2.sure, d.t0, d.t1, d.profil.mumSayisi], [3600, dort.A2.t0, Math.max(...c2.n.map((n) => n.t)) + 3600, (d.t1 - d.t0) / 900], "1h'te taşınan sağ uç 1h mumunun kapanışında biter");
  t.esit(d.t1, dort.A2.t1 - 10 * 3600, "sağ uç 10 adet 1h mumu sola gitti");
  const birSaat = d;
  await zdSec("4h");
  d = await sonuc(A2.id);
  t.esit([d.t0, d.t1, sec(d.profil)], [birSaat.t0, birSaat.t1, sec(birSaat.profil)], "4h'e dönünce aralık ve profil 1h'teki ile aynı");
  {
    const k = await kutu(A2.id), x0 = await zamanX(d.t0), x1 = await zamanX(d.t1);
    t.dogru(Math.abs(k.sol - x0) <= 1 && Math.abs(k.sag - x1) <= 1, `4h: sağ kenar mumun içinde biter (${k.sag.toFixed(1)}, beklenen ${x1.toFixed(1)})`);
  }
  // 4h'te sol uç taşınırsa sağdaki mumun süresi (1h) korunur.
  h = await tutamaklar(A2.id);
  const solTutamak = h[0].x < h[1].x ? h[0] : h[1];
  hedef = await yer(s, await s.calistir((z) => durum.mumlar.findIndex((m) => m[0] === z), birSaat.t0 - 2 * S4), 0.5);
  await s.surukle(solTutamak.x, solTutamak.y, hedef.x, solTutamak.y);
  await s.kare(2);
  c2 = await cizimi(A2.id);
  d = await ayni(A2.id, "4h'te sol uç taşındı");
  t.esit([c2.sure, d.t0, d.t1], [3600, birSaat.t0 - 2 * S4, birSaat.t1], "sol uç taşınınca sağ uç yerinde kalır (sağdaki mumun süresi korunur)");

  // ─── Stil: çubuk ve ayar penceresi ─────────────────────────────────────────
  await s.tus("Escape");
  k1 = await kutu(A1.id);
  await s.tikla(k1.ox, k1.oy);
  await s.kare(2);
  t.esit((await hal()).secili, A1.id, "kutunun içine tıklanınca seçilir");
  await s.ogeyeTikla('#cizim-ayar [data-stil-alan="uzat"]');
  await s.kare(2);
  {
    const c = await cizdir(A1.id, true);
    t.esit([(await cizimi(A1.id)).stil, c.yatay.length, c.yatay.every((x) => x.x1 === c.kutu.sol && x.x2 === Math.round(c.genislik))], [{ uzat: true }, 3, true], "çubuktaki 'sağa uzat': POC/VAH/VAL sağ kenara kadar");
    t.dogru(c.yazilar.length >= 1 && c.yazilar.every((x) => x.hiza === "right" && x.taban === "bottom" && x.x === Math.round(c.genislik) - 4), "uzatılınca etiketler sağ kenarda, çizginin üstünde");
  }
  await s.calistir((id) => stilYaz(cizim.depo.BTCUSDT.find((x) => x.id === id), { renk: "#00aa00", dolguSaydamlik: 0.5, poc: "#112233" }), A1.id);
  await s.kare(2);
  {
    const c = await cizdir(A1.id);
    t.esit([c.dolgular[0].renk, c.dolgular.some((x) => x.renk === rgba("#00aa00", 0.5)), c.dolgular.some((x) => x.renk === rgba("#00aa00", 0.5 * 0.36)), c.yatay.some((x) => x.renk === "#112233" && x.desen === "")],
      [rgba("#00aa00", 0.05), true, true, true], "çubuk rengi, opaklığı ve POC rengi stilden");
    t.esit(await s.calistir(() => { const d = document.querySelector('#cizim-ayar [data-stil-alan="renk"]').degerAl(); return [d.renk, d.saydamlik, document.querySelector('#cizim-ayar [data-stil-alan="poc"]').degerAl().renk]; }),
      ["#00aa00", 0.5, "#112233"], "çubuktaki renk düğmeleri stili gösterir");
  }
  // Ayar penceresi: çift tık.
  k1 = await kutu(A1.id);
  await s.ciftTikla(k1.ox, k1.oy);
  await s.kare(2);
  let pn = await pencere();
  t.esit([pn?.baslik, pn?.hedef, pn?.bilgi], ["Hacim profili", "cizim", "240 mum (15m)"], "çift tık ayar penceresini açar; bilgi satırı");
  t.esit(await s.calistir((P) => [document.querySelector(`${P} [data-ha="satir"]`).degerAl(), document.querySelector(`${P} [data-ha="degerAlani"]`).degerAl(), document.querySelector(`${P} [data-ha="genislik"]`).degerAl(),
    ...["ayrim", "uzat", "etiket"].map((a) => document.querySelector(`${P} [data-ha="${a}"]`).degerAl())], P), [24, 70, 70, true, true, true], "pencere çizimin ayarını gösterir (24 satır, %70, genişlik %70, ayrım, uzat, etiket)");
  await s.tus("k");
  t.esit((await hal()).arac, "imlec", "pencere açıkken araç kısayolu çalışmaz");
  await tik("satir");
  await s.ogeyeTikla('.bl-liste-satir[data-deger="48"]');
  await s.kare(2);
  d = await ayni(A1.id, "48 satır", { satir: 48, degerAlani: 0.7 });
  t.esit([d.profil.satirSayisi, (await cizimi(A1.id)).stil.satir], [48, 48], "satır sayısı 48 (çizimin stilinde)");
  const degerYazKutuya = async (deger) => { await s.ogeyeTikla(`${P} [data-ha="degerAlani"] input`, { sayi: 3 }); await s.yaz(deger); await s.tus("Tab"); await s.kare(2); };
  await degerYazKutuya("40");
  d = await ayni(A1.id, "değer alanı %40", { satir: 48, degerAlani: 0.4 });
  const dar = d.profil.vah - d.profil.val;
  await degerYazKutuya("5");
  t.esit((await cizimi(A1.id)).stil.degerAlani, 40, "geçersiz değer (5) uygulanmaz");
  await degerYazKutuya("90");
  d = await ayni(A1.id, "değer alanı %90", { satir: 48, degerAlani: 0.9 });
  t.dogru(d.profil.vah - d.profil.val > dar && d.profil.vaHacim >= 0.9 * d.profil.hacim * (1 - 1e-9), "değer alanı büyüyünce VAH–VAL genişler, hacmin en az %90'ını taşır");
  const hesapOnce = d.hesap;
  await degerYaz(s, `${P} [data-ha="genislik"]`, "40");
  await tik("ayrim");
  await tik("uzat");
  await tik("etiket");
  t.esit([(await cizimi(A1.id)).stil, (await sonuc(A1.id)).hesap], [{ uzat: false, renk: "#00aa00", dolguSaydamlik: 0.5, poc: "#112233", satir: 48, degerAlani: 90, genislik: 40, ayrim: false, etiket: false }, hesapOnce],
    "genişlik, ayrım, uzat, etiket çizimin stiline yazılır; yalnızca çizimi değiştirir (yeniden hesap yok)");
  {
    const c = await cizdir(A1.id), w = c.kutu.sag - c.kutu.sol, cubuklar = c.dolgular.slice(1);
    t.esit([cubuklar.length, c.yazilar.length, c.yatay.every((x) => x.x2 === c.kutu.sag)], [d.profil.toplam.filter((v) => v > 0).length, 0, true], "ayrım kapalı: satır başına tek çubuk; etiket yok; çizgiler aralıkta");
    t.yakin(Math.max(...cubuklar.map((x) => x.w)), w * 0.4, 1e-6, "en uzun çubuk aralığın %40'ı");
  }
  t.esit([(await cizimi(A2.id)).stil ?? null, (await stil(A2.id)).satir, await s.calistir(() => ayar.stil?.["hacim-araligi"] ?? null)], [null, 24, null], "öbür çizim ve varsayılan değişmedi");
  await tik("tamam");
  t.esit([await pencere(), (await hal()).secili], [null, A1.id], "Tamam kapatır; çizim seçili kalır");
  // Çubuktaki dişli de açar; Esc kapatır.
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="ayar"]');
  await s.kare(2);
  t.esit((await pencere())?.hedef, "cizim", "çubuktaki ayar düğmesi pencereyi açar");
  await kapat();
  t.esit(await pencere(), null, "Esc pencereyi kapatır");
  // Araç düğmesine çift tık (seçili hacim profili yokken): varsayılan ayar.
  await kapat();
  const dugme = await s.kutu('#araclar [data-arac="hacim-araligi"]');
  await s.ciftTikla(dugme.ox, dugme.oy);
  await s.kare(2);
  pn = await pencere();
  t.esit([pn?.baslik, pn?.hedef], ["Hacim profili · varsayılan ayar", "varsayilan"], "araç düğmesine çift tık varsayılan ayarı düzenler");
  await tik("satir");
  await s.ogeyeTikla('.bl-liste-satir[data-deger="96"]');
  await s.kare(2);
  t.esit([await s.calistir(() => ayar.stil["hacim-araligi"].satir), (await depoOku(s, DEPO.ayar)).stil["hacim-araligi"].satir, (await sonuc(A2.id)).profil.satirSayisi, (await sonuc(A1.id)).profil.satirSayisi],
    [96, 96, 96, 48], "varsayılan değişir ve kaydedilir; kendi ayarı olmayan çizim izler, olan değişmez");
  await ayni(A2.id, "varsayılan 96 satır", { satir: 96, degerAlani: 0.7 });
  await kapat(); await kapat();
  t.esit([await pencere(), (await hal()).arac], [null, "imlec"], "pencere kapandı, imlece dönüldü");

  // ─── Görünüş: açık ve koyu tema ────────────────────────────────────────────
  await s.calistir(() => varsayilanStilSifirla("hacim-araligi"));
  await s.calistir((id) => { const c = cizim.depo.BTCUSDT.find((x) => x.id === id); delete c.stil; cizimKaydet(); yenidenCiz(); }, A1.id);
  for (const koyu of [false, true]) {
    const ad = koyu ? "koyu" : "acik";
    await s.tema(koyu);
    await s.fare("mouseMoved", 5, 5);
    await s.kare(4);
    await s.ekranGoruntusu(t.cikti(`hacim-araligi-${ad}.png`));
    k1 = await kutu(A2.id);
    await s.tikla(k1.ox, k1.oy);
    await s.fare("mouseMoved", 5, 5);
    await s.kare(4);
    await s.ekranGoruntusu(t.cikti(`hacim-araligi-${ad}-secili.png`));
    await s.ciftTikla(k1.ox, k1.oy);
    await s.kare(4);
    await s.ekranGoruntusu(t.cikti(`hacim-araligi-${ad}-pencere.png`));
    await kapat(); await kapat();
  }
  await s.tema(false);

  // ─── Yenileme: hepsi yerinde ───────────────────────────────────────────────
  const onceListe = await liste(), onceProfil = { A1: await sonuc(A1.id), A2: await sonuc(A2.id), A3: await sonuc(A3.id) };
  await yenile(s);
  t.esit(await liste(), onceListe, "yenilemede çizimler aynen (zamanlar, sure, stil)");
  await hazir(A1.id); await hazir(A2.id); await hazir(A3.id);
  for (const [ad, c] of [["A1", A1], ["A2", A2], ["A3", A3]]) {
    d = await sonuc(c.id);
    t.esit([d.t0, d.t1, sec(d.profil)], [onceProfil[ad].t0, onceProfil[ad].t1, sec(onceProfil[ad].profil)], `yenilemeden sonra ${ad}: aralık ve profil aynı`);
  }
  t.esit(await s.calistir(() => replaySaati()), saat, "replay saati yerinde");
  await ayni(A3.id, "yenilemeden sonra sağ ucu gelecekte olan");

  // ─── Silme ─────────────────────────────────────────────────────────────────
  k1 = await kutu(A1.id);
  await s.tikla(k1.ox, k1.oy);
  await s.tus("Delete");
  await s.kare(2);
  t.esit([(await liste()).map((x) => x.id), (await hal()).secili, await s.calistir((id) => haBellek.has(id), A1.id)], [[A2.id, A3.id, A4.id], null, false], "Delete seçili profili siler (önbelleği de)");
  k1 = await kutu(A2.id);
  await s.sagTikla(k1.ox, k1.oy);
  await s.kare(2);
  t.esit((await liste()).map((x) => x.id), [A3.id, A4.id], "sağ tık siler");
  k1 = await kutu(A3.id);
  await s.tikla(k1.ox, k1.oy);
  await s.kare(2);
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="sil"]');
  await s.kare(2);
  t.esit([(await liste()).map((x) => x.id), (await depoOku(s, DEPO.cizim)).BTCUSDT.map((x) => x.id)], [[A4.id], [A4.id]], "çubuktaki Sil siler; depodan da kalkar");
  s.diyalogCevabi(true);
  await s.ogeyeTikla("#hepsini-sil");
  t.esit(await liste(), [], "çöp kalanını siler");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 300000;
