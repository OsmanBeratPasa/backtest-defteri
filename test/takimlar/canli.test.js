"use strict";

// Canlı mod (Tur 9, parça 9b): dosya mumlarının sonuna eksiklerin eklenmesi, açık mumun güncellenmesi, kapanan mumla
// yeni mum ve göstergeler, replay açıkken geleceğin gizli kalması, parite değişince akışın değişmesi, yeniden bağlanınca
// boşluğun dolması, Binance'e ulaşılamazsa tek uyarı, üst çubuktaki rozet.
//
// GERÇEK AĞA ÇIKMAZ. test/kos.js her sayfaya canlı modu kapatan ve dış fetch/WebSocket'i engelleyen betiği koyar
// (window.canliTest = { kapali: true }). Bu takım sayfayı about:blank'te açar, ardından kendi betiğini ekler (sırayla
// çalışır, kos.js'inkinden sonra): window.canliTest sahte bir kaynak olur ({ eksikMumlar, akis }); js/replay.js
// bnEksikMumlar / bnAkis yerine onu kullanır. Sahte "sunucu" mumlarını dosyanın son mumundan türetir, zamandan bağımsızdır.
const { PENCERE, hazirBekle, sec, bildirimler } = require("./_yardimci");

// Sahte kaynak. Sunucunun bildiği mumlar (anahtar başına): dosyanın son mumu L'nin kesin (kapanmış) hâli — dosya onu
// kapanmadan yazmış gibi değerleri farklı —, ardından 3 + ek[anahtar] kapanmış mum ve bir açık mum. eksikMumlar
// sonZaman'dan sonrakileri döndürür (sözleşmedeki gibi). hata verilirse eksikMumlar onu fırlatır.
const SAHTE = `(() => {
  const ZDS = { "15m": 900, "1h": 3600, "4h": 14400, "1D": 86400 };
  const k = window.canliTest = {
    cagri: [], akislar: [], ek: {}, hata: null,
    sunucu(p, z) {
      const a = window.VERI[p + "_" + z], L = a[a.length - 1], s = ZDS[z], n = 3 + (k.ek[p + "_" + z] || 0);
      const mum = (j) => { const c = L[4] + j * 10; return [L[0] + j * s, c, c + 20, c - 20, c + 5, 100 + j]; };
      const kapali = [[L[0], L[1], L[2] + 7, L[3] - 7, L[4] + 3, L[5] + 11]];
      for (let j = 1; j <= n; j++) kapali.push(mum(j));
      return { kapali, acik: mum(n + 1) };
    },
    async eksikMumlar(p, z, sonZaman) {
      k.cagri.push({ p, z, sonZaman });
      await new Promise((c) => setTimeout(c, 5));
      if (k.hata) throw new Error(k.hata);
      const v = k.sunucu(p, z);
      return { kapali: v.kapali.filter((m) => m[0] > sonZaman), acik: v.acik[0] > sonZaman ? v.acik : null };
    },
    akis(p, z, g) {
      const a = { p, z, g, kapandi: false, kapat() { a.kapandi = true; } };
      k.akislar.push(a);
      return a;
    },
  };
})();`;

async function sahteSayfa(t, ekBetik = "") {
  const s = await t.sayfa("about:blank", PENCERE);
  await s.cdp("Page.addScriptToEvaluateOnNewDocument", { source: SAHTE + ekBetik });
  await s.git(s.adres("replay.html"));
  await hazirBekle(s);
  return s;
}

module.exports = async (t) => {
  // ─── Varsayılan test ortamı: canlı mod kapalı, ağ yok ─────────────────────
  {
    const s = await t.sayfa("replay.html", PENCERE);
    await hazirBekle(s);
    await s.bekle(100);
    const d = await s.calistir(() => ({
      dosya: durum.mumlar === window.VERI[`${durum.parite}_${durum.zd}`],
      rozet: [document.querySelector("#canli-rozet").dataset.durum, document.querySelector("#canli-rozet").textContent.trim()],
      kaynak: canliKaynak(),
    }));
    t.esit(d, { dosya: true, rozet: ["yok", "Bağlantı yok"], kaynak: null }, "kos.js ortamında canlı mod kapalı: dosya verisi, rozet 'Bağlantı yok'");
    t.esit((await bildirimler(s)).filter((b) => b.includes("Binance")), [], "kapalı canlı mod uyarı vermez");
    const ag = await s.calistir(async () => {
      const f = await fetch("https://data-api.binance.vision/api/v3/ping").then(() => "gitti", (e) => e.message);
      const w = await new Promise((c) => { const x = new WebSocket("wss://data-stream.binance.vision/ws/btcusdt@kline_4h"); x.onclose = () => c("kapandı"); x.onopen = () => c("açıldı"); });
      return { f: f.startsWith("Test: ağ kapalı"), w };
    });
    t.esit(ag, { f: true, w: "kapandı" }, "test ortamında dış fetch ve WebSocket engelli");
    t.esit(s.hatalar, [], "varsayılan sayfada hata yok");
    await s.kapat();
  }

  const s = await sahteSayfa(t);
  const SURE = 14400;
  const bilgi = () => s.calistir(() => {
    const a = window.VERI[`${durum.parite}_${durum.zd}`], m = durum.mumlar, md = mumSerisi.data(), hd = hacimSerisi.data();
    return {
      parite: durum.parite, zd: durum.zd, replay: durum.replay, n: m.length, dosyaN: a.length, i: durum.i, bitis: durum.bitis,
      son: m[m.length - 1], dosyaSon: a[a.length - 1], dosyaSonDizide: m[a.length - 1],
      grafikSon: md.length ? [md.at(-1).time, md.at(-1).open, md.at(-1).high, md.at(-1).low, md.at(-1).close] : null,
      hacimSon: hd.length ? [hd.at(-1).time, hd.at(-1).value] : null, grafikN: md.length,
      ardisik: m.slice(a.length - 2).every((x, k, d) => k === 0 || x[0] - d[k - 1][0] === ZD[durum.zd]),
      rozet: document.querySelector("#canli-rozet").dataset.durum, rozetYazi: document.querySelector("#canli-rozet").textContent.trim(),
      akis: canliTest.akislar.length, cagri: canliTest.cagri.length,
      sagda: gorunenDizi().to >= durum.i,
    };
  });
  // VWAP'ın son değeri, sayfadan bağımsız hesap (4h'te gün VWAP'ı: aynı UTC gününün mumları, tipik × hacim).
  const vwapKarsilastir = () => s.calistir(() => {
    const m = durum.mumlar, j = durum.i, gun = (x) => Math.floor(x[0] / 86400);
    let pv = 0, v = 0;
    for (let k = j; k >= 0 && gun(m[k]) === gun(m[j]); k--) { pv += ((m[k][2] + m[k][3] + m[k][4]) / 3) * m[k][5]; v += m[k][5]; }
    const d = vwapSerisi.data().at(-1);
    return { zaman: d.time === m[j][0], fark: Math.abs(d.value - pv / v) };
  });
  const akis = (k = -1) => s.calistir((k) => { const a = canliTest.akislar.at(k); return { p: a.p, z: a.z, kapandi: a.kapandi }; }, k);
  const gonder = (m, kapandi, k = -1) => s.calistir((m, kapandi, k) => canliTest.akislar.at(k).g.mum(m, kapandi), m, kapandi, k);
  const durumGonder = (ad, k = -1) => s.calistir((ad, k) => canliTest.akislar.at(k).g.durum(ad), ad, k);

  // ─── Açılış: eksik mumlar eklenir, dosyanın son mumu kesin değeriyle değişir ─
  await s.bekleKosul(() => canliTest.akislar.length === 1, { ad: "akış açıldı" });
  let b = await bilgi();
  const ilk = await s.calistir(() => canliTest.cagri[0]);
  const dosyaSondanIkinci = await s.calistir(() => { const a = window.VERI.BTCUSDT_4h; return a[a.length - 2][0]; });
  t.esit(ilk, { p: "BTCUSDT", z: "4h", sonZaman: dosyaSondanIkinci }, "eksikler bir mum geriden istenir (sonZaman = dosyanın sondan ikinci mumu)");
  const sunucu = await s.calistir(() => canliTest.sunucu("BTCUSDT", "4h"));
  const L = b.dosyaSon[0];
  t.esit([b.n, b.i, b.dosyaSonDizide, b.son], [b.dosyaN + 4, b.dosyaN + 3, sunucu.kapali[0], sunucu.acik], "3 kapanmış + 1 açık mum eklendi; dosyanın son mumu kesin değeriyle değişti");
  t.dogru(b.dosyaSon[4] !== sunucu.kapali[0][4], "window.VERI'deki dizi değişmedi (son mumu dosyadaki gibi)");
  t.esit(await s.calistir(() => durum.mumlar !== window.VERI.BTCUSDT_4h), true, "durum.mumlar dosya dizisinin kopyası");
  t.esit([b.grafikSon, b.hacimSon], [sunucu.acik.slice(0, 5), [sunucu.acik[0], sunucu.acik[5]]], "grafiğin son mumu ve hacmi açık mum");
  t.esit([b.ardisik, b.bitis === b.i, b.sagda], [true, true, true], "mumlar boşluksuz, pencere son mumda, görünüm sağa yaslı");
  t.esit([b.rozet, b.rozetYazi], ["baglaniyor", "Bağlanıyor"], "akış bağlanana kadar rozet 'Bağlanıyor'");
  t.esit(await akis(), { p: "BTCUSDT", z: "4h", kapandi: false }, "akış BTCUSDT 4h için açık");

  // Bağlandı: rozet Canlı; bağlantıda boşluk yeniden istenir ama aynı mumlar iki kez eklenmez.
  await durumGonder("baglandi");
  await s.bekleKosul(() => canliTest.cagri.length === 2 && !canli.dolduruluyor, { ad: "bağlanınca doldurma" });
  b = await bilgi();
  t.esit([b.rozet, b.rozetYazi, b.n, b.ardisik], ["canli", "Canlı", b.dosyaN + 4, true], "bağlanınca rozet 'Canlı'; ikinci istekte mum iki kez eklenmedi");
  t.esit(await s.calistir(() => canliTest.cagri[1].sonZaman === durum.mumlar.at(-2)[0]), true, "ikinci istek dizinin sondan ikinci mumundan");

  // ─── Açık mum: son mum yerinde güncellenir ─────────────────────────────────
  const A = sunucu.acik, acik2 = [A[0], A[1], A[2] + 50, A[3], A[4] + 40, A[5] + 2];
  const vwapOnce = await s.calistir(() => vwapSerisi.data().at(-1).value);
  await gonder(acik2, false);
  await s.kare(2);
  b = await bilgi();
  t.esit([b.n, b.i, b.son, b.grafikSon, b.hacimSon, b.grafikN], [b.dosyaN + 4, b.dosyaN + 3, acik2, acik2.slice(0, 5), [A[0], acik2[5]], b.bitis - (await s.calistir(() => durum.ofset)) + 1],
    "açık mum güncellemesi son mumu değiştirir, yeni mum eklemez (grafik ve hacim dahil)");
  let v = await vwapKarsilastir();
  t.dogru(v.zaman && v.fark < 1e-6, `açık mumda VWAP yeniden hesaplandı (${JSON.stringify(v)})`);
  t.dogru(vwapOnce !== (await s.calistir(() => vwapSerisi.data().at(-1).value)), "VWAP'ın son değeri değişti");
  // Bilgi satırı ("sonMum" olayı) açık mumun yeni kapanışını gösterir; mum kapanmayı beklemez.
  t.esit(await s.calistir(() => { const k = bsMetinler(durum.i).k; return [bsDurum.yazilan.k === k, document.querySelector("#bilgi-satiri").textContent.includes(k)]; }), [true, true],
    "bilgi satırı açık mumun güncel kapanışını gösterir");

  // ─── Kapanan mum ve yeni mum: ilerle() yolundan ────────────────────────────
  const kapanan = [A[0], A[1], A[2] + 60, A[3] - 5, A[4] + 45, A[5] + 3];
  const yeni = [A[0] + SURE, kapanan[4], kapanan[4] + 15, kapanan[4] - 10, kapanan[4] + 8, 42];
  const mumSayac = await s.calistir(() => { window.__mumOlayi = 0; olay.dinle("mum", () => window.__mumOlayi++, "test"); return true; });
  t.dogru(mumSayac, "mum olayı sayacı kuruldu");
  await gonder(kapanan, true);
  await gonder(yeni, false);
  await s.kare(3);
  b = await bilgi();
  t.esit([b.n, b.i, b.bitis, b.son, b.grafikSon, await s.calistir(() => durum.mumlar.at(-2))], [b.dosyaN + 5, b.dosyaN + 4, b.dosyaN + 4, yeni, yeni.slice(0, 5), kapanan],
    "kapanan mum kesin değeriyle kaldı, yeni mum eklendi ve grafikte");
  t.esit(await s.calistir(() => window.__mumOlayi), 1, "yeni mumda bir kez 'mum' olayı");
  v = await vwapKarsilastir();
  t.dogru(v.zaman && v.fark < 1e-6, `yeni mumda VWAP güncel (${JSON.stringify(v)})`);
  t.esit(await s.calistir(() => document.querySelector('[data-bs="k"]').textContent), await s.calistir((k) => fiyatBicimle(k), yeni[4]), "bilgi satırı yeni mumun kapanışını gösteriyor");
  t.esit([b.sagda, b.ardisik], [true, true], "yeni mumdan sonra görünüm sağa yaslı, mumlar boşluksuz");
  t.esit(await s.calistir(() => rvwapSerisi.data().at(-1).time === durum.mumlar[durum.i][0] && Number.isFinite(rvwapSerisi.data().at(-1).value)), true, "Rolling VWAP yeni mumda güncel");

  // ─── Replay açıkken: yalnız dizinin sonuna eklenir ─────────────────────────
  await s.calistir(() => replayBaslat(durum.mumlar.length - 120));
  await s.kare(3);
  const once = await s.calistir(() => ({ i: durum.i, gorunen: JSON.stringify(durum.mumlar.slice(0, durum.i + 1)), grafik: JSON.stringify(mumSerisi.data().at(-1)), grafikN: mumSerisi.data().length, n: durum.mumlar.length, olay: window.__mumOlayi }));
  b = await bilgi();
  t.esit([b.replay, b.rozet, b.rozetYazi], [true, "replay", "Replay"], "replay açıkken rozet 'Replay'");
  const yeni2 = [yeni[0] + SURE, yeni[4], yeni[4] + 9, yeni[4] - 9, yeni[4] + 1, 7];
  await gonder([...yeni.slice(0, 5), 999], true); // yeni'nin kesin hâli (hacim 999)
  await gonder(yeni2, false);
  await gonder([yeni2[0], yeni2[1], yeni2[2] + 1, yeni2[3], yeni2[4] + 1, 8], false);
  await s.kare(3);
  const sonra = await s.calistir(() => ({ i: durum.i, gorunen: JSON.stringify(durum.mumlar.slice(0, durum.i + 1)), grafik: JSON.stringify(mumSerisi.data().at(-1)), grafikN: mumSerisi.data().length, n: durum.mumlar.length, olay: window.__mumOlayi }));
  t.esit([sonra.i, sonra.gorunen === once.gorunen, sonra.grafik, sonra.grafikN, sonra.olay], [once.i, true, once.grafik, once.grafikN, once.olay],
    "replay açıkken durum.i, açılmış mumlar, grafik ve olaylar değişmedi");
  t.esit(sonra.n, once.n + 1, "replay açıkken yeni mum yalnız dizinin sonuna eklendi");
  t.esit(await s.calistir(() => [durum.mumlar.at(-2)[5], durum.mumlar.at(-1)[5]]), [999, 8], "dizinin sonu canlıdan güncel (gelecek, gizli)");
  // Replay canlı uca kadar geldiyse açık mumun güncellemesi açılmış mumu değiştirmez.
  await s.calistir(() => { replayBaslat(durum.mumlar.length - 2); ilerle(); });
  await s.kare(2);
  const uc = await s.calistir(() => ({ i: durum.i, n: durum.mumlar.length, m: durum.mumlar[durum.i] }));
  t.esit(uc.i, uc.n - 1, "replay verinin son (açık) mumunda");
  await gonder([uc.m[0], uc.m[1], uc.m[2] + 100, uc.m[3], uc.m[4] + 100, uc.m[5] + 5], false);
  await s.kare(2);
  t.esit(await s.calistir(() => [durum.i, durum.mumlar[durum.i], mumSerisi.data().at(-1).close, durum.mumlar.length]), [uc.i, uc.m, uc.m[4], uc.n],
    "replay açıkken açılmış son mum canlı güncellemeyle değişmez");

  // Bitir: veri canlı diziye döner (ekran replay'in kaldığı yerde kalır, mevcut davranış); aynı akış sürer.
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay && durum.i === durum.mumlar.length - 1, { ad: "replay bitti" });
  await s.kare(3);
  b = await bilgi();
  t.esit([b.rozet, b.akis, (await akis()).kapandi, b.n, b.son[0], b.i, b.ardisik], ["canli", 1, false, once.n + 1, yeni2[0], once.n, true], "Bitir'de görünüm canlı diziye döner, akış sürer");
  await s.calistir(() => gorunumuKur(durum.i - 150, durum.i + 15)); // son muma dön (kullanıcının sağa kaydırması gibi)
  await s.kare(4);

  // ─── Parite değişince: eski akış kapanır, yenisi açılır ────────────────────
  const btcN = b.n;
  await sec(s, "#parite", "ETHUSDT");
  await s.bekleKosul(() => durum.parite === "ETHUSDT" && canliTest.akislar.length === 2 && !canli.dolduruluyor && durum.mumlar.length === window.VERI.ETHUSDT_4h.length + 4, { ad: "ETH akışı" });
  t.esit([await akis(0), await akis(1)], [{ p: "BTCUSDT", z: "4h", kapandi: true }, { p: "ETHUSDT", z: "4h", kapandi: false }], "parite değişince eski akış kapandı, yenisi açıldı");
  b = await bilgi();
  t.esit([b.rozet, b.n, b.ardisik], ["baglaniyor", b.dosyaN + 4, true], "ETH'de eksikler eklendi, yeni akış bağlanıyor");
  const ethN = b.n;
  await gonder([yeni2[0] + SURE, 1, 2, 0.5, 1.5, 1], false, 0); // eski (kapalı) akıştan geç gelen mum
  await s.kare(2);
  t.esit((await bilgi()).n, ethN, "kapatılan akıştan gelen mum yok sayılır");

  // Geri BTC: canlı dizi kullanılır, mumlar iki kez eklenmez.
  await sec(s, "#parite", "BTCUSDT");
  await s.bekleKosul(() => durum.parite === "BTCUSDT" && canliTest.akislar.length === 3 && !canli.dolduruluyor, { ad: "BTC akışı" });
  await s.kare(2);
  b = await bilgi();
  t.esit([b.n, b.ardisik, b.son[0]], [btcN, true, yeni2[0]], "aynı parite yeniden yüklenince canlı dizi kullanılır, eksikler iki kez eklenmez");
  t.esit(await s.calistir(() => canliTest.cagri.at(-1)), { p: "BTCUSDT", z: "4h", sonZaman: await s.calistir(() => durum.mumlar.at(-2)[0]) }, "yeniden yüklemede istek canlı dizinin sondan ikinci mumundan");

  // Zaman dilimi değişince de akış değişir.
  await s.ogeyeTikla('#zd-secici input[value="1h"]');
  await s.bekleKosul(() => durum.zd === "1h" && canliTest.akislar.length === 4 && !canli.dolduruluyor, { ad: "1h akışı" });
  t.esit([(await akis(2)).kapandi, await akis(3)], [true, { p: "BTCUSDT", z: "1h", kapandi: false }], "zaman dilimi değişince akış değişti");
  await s.calistir(() => document.activeElement.blur());
  await s.ogeyeTikla('#zd-secici input[value="4h"]');
  await s.bekleKosul(() => durum.zd === "4h" && canliTest.akislar.length === 5 && !canli.dolduruluyor, { ad: "4h akışı" });
  await s.calistir(() => document.activeElement.blur());

  // ─── Yeniden bağlanma: aradaki boşluk doldurulur ───────────────────────────
  await durumGonder("baglandi");
  await s.bekleKosul(() => !canli.dolduruluyor, { ad: "doldurma" });
  await durumGonder("koptu");
  b = await bilgi();
  t.esit([b.rozet, b.rozetYazi], ["yok", "Bağlantı yok"], "kopunca rozet 'Bağlantı yok'");
  // Kopukken sunucuda 3 mum daha kapandı: sunucunun açık mumu L + 7 mum.
  await s.calistir(() => { canliTest.ek.BTCUSDT_4h = 3; });
  const cagri = (await bilgi()).cagri;
  await durumGonder("baglandi");
  await s.bekleKosul((c) => canliTest.cagri.length > c && !canli.dolduruluyor, { ad: "yeniden bağlanınca doldurma" }, cagri);
  await s.kare(2);
  b = await bilgi();
  const sunucu2 = await s.calistir(() => canliTest.sunucu("BTCUSDT", "4h"));
  t.esit([b.rozet, b.son, b.n, b.ardisik, b.i, b.sagda], ["canli", sunucu2.acik, b.dosyaN + 7, true, b.dosyaN + 6, true],
    "yeniden bağlanınca boşluk dolduruldu (L + 7 açık mum), mumlar boşluksuz, görünüm sağda");
  t.esit(sunucu2.acik[0], L + 7 * SURE, "sunucunun açık mumu beklenen yerde");

  // Akış bir mumu atlarsa (zaman boşluğu) arası istenir.
  await s.calistir(() => { canliTest.ek.BTCUSDT_4h = 5; });
  const atlayan = await s.calistir(() => canliTest.sunucu("BTCUSDT", "4h").acik);
  await gonder(atlayan, false);
  await s.bekleKosul(() => !canli.dolduruluyor && durum.mumlar.length === window.VERI.BTCUSDT_4h.length + 9, { ad: "atlanan mumlar" });
  b = await bilgi();
  t.esit([b.son, b.ardisik], [atlayan, true], "akış mum atlayınca aradakiler REST'ten geldi");

  // Geri kaydırılmışken yeni mum: görünüm yerinde kalır.
  const gorunum = await s.calistir(() => { const r = gorunenDizi(); gorunumuKur(r.from - 400, r.to - 400); return true; });
  t.dogru(gorunum, "görünüm geri kaydırıldı");
  await s.kare(4);
  const geride = await s.calistir(() => gorunenDizi());
  await gonder([atlayan[0] + SURE, 1, 2, 0.5, 1.5, 1], false);
  await s.kare(3);
  const geride2 = await s.calistir(() => gorunenDizi());
  t.dogru(Math.abs(geride2.from - geride.from) < 0.5 && Math.abs(geride2.to - geride.to) < 0.5, `geri kaydırılmışken yeni mum görünümü kaydırmaz (${JSON.stringify([geride, geride2])})`);
  t.esit(await s.calistir(() => durum.i === durum.mumlar.length - 1), true, "geri kaydırılmışken de yeni mum açıldı");

  t.esit((await bildirimler(s)).filter((x) => x.includes("Binance")), [], "bağlantı varken uyarı yok");
  t.esit(s.hatalar, [], "sayfada hata yok");
  await s.kapat();

  // ─── Binance'e ulaşılamıyor: dosya verisi, tek uyarı ──────────────────────
  const u = await sahteSayfa(t, `canliTest.hata = "Ağ hatası";`);
  await u.bekleKosul(() => canliTest.akislar.length === 1, { ad: "akış açıldı (ulaşılamaz)" });
  const uyarilar = async () => (await u.calistir(() => [...document.querySelectorAll("#olay-liste [data-bildirim]")].map((e) => e.dataset.bildirim)))
    .filter((x) => x.includes("Binance'e ulaşılamadı"));
  t.esit((await uyarilar()).length, 1, "ulaşılamazsa Olaylar'da bir uyarı");
  t.esit(await u.calistir(() => [durum.mumlar === window.VERI.BTCUSDT_4h, document.querySelector("#canli-rozet").dataset.durum]), [true, "yok"], "dosya verisiyle çalışır, rozet 'Bağlantı yok'");
  await u.calistir(() => { const a = canliTest.akislar.at(-1).g; a.durum("koptu"); a.durum("baglandi"); a.durum("koptu"); });
  await sec(u, "#parite", "SOLUSDT");
  await u.bekleKosul(() => durum.parite === "SOLUSDT" && canliTest.akislar.length === 2 && !canli.dolduruluyor, { ad: "SOL" });
  await u.calistir(() => canliTest.akislar.at(-1).g.durum("baglandi"));
  await u.bekleKosul(() => !canli.dolduruluyor && canliTest.cagri.length >= 4, { ad: "tekrar denemeler" });
  t.esit((await uyarilar()).length, 1, "tekrar tekrar başarısız olunca da tek uyarı");
  t.esit(await u.calistir(() => [durum.mumlar === window.VERI.SOLUSDT_4h, durum.i === durum.mumlar.length - 1]), [true, true], "parite değişimi dosya verisiyle çalışıyor");
  // Sayfa çalışıyor: replay başlar ve ilerler.
  await u.calistir(() => { replayBaslat(durum.mumlar.length - 50); ilerle(); });
  t.esit(await u.calistir(() => [durum.replay, durum.i, document.querySelector("#canli-rozet").dataset.durum]), [true, (await u.calistir(() => durum.mumlar.length)) - 49, "replay"], "ulaşılamazken replay çalışıyor");
  t.esit(u.hatalar, [], "ulaşılamazken sayfada hata yok");
};
