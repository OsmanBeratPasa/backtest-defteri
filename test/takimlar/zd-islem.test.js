"use strict";

// Tur 49: replay'de açık işlem ya da bekleyen emir varken zaman dilimi değişir. Her an bir kez değerlendirilir; yeni
// dilimin ilk mumunun bakılmış kısmı (girişten önceki fiyatlar) stop, hedef ya da dolum yazdırmaz.
const { DEPO, ac, depoOku } = require("./_yardimci");

module.exports = async (t) => {
  // ─── Saf hesap ─────────────────────────────────────────────────────────────
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/hesap/ince-mum.js");
  const saf = b.calistir(() => {
    const u = { sure: 180, m: [[0, 10, 12, 9, 11, 1], [180, 11, 15, 7, 13, 1], [360, 13, 14, 12, 13, 1]] };
    const bes = { sure: 300, m: [[0, 10, 15, 7, 12, 1], [300, 12, 14, 11, 13, 1]] };
    return { p: imParcalar([u, bes], 300, 540), tek: imParcalar([u], 180, 540).length, bosluk: imParcalar([{ sure: 180, m: [u.m[0], u.m[2]] }], 0, 540).map((x) => x.mum[0]),
      son: [imSonFiyat([u, bes], 300), imSonFiyat([u, bes], 360), imSonFiyat([u], -1)], bir: imBirlestir(imParcalar([u, bes], 0, 300), 0) };
  });
  t.esit(saf.p.map((x) => [x.mum[0], x.mum[2], x.mum[3], x.son]), [[300, 14, 11, 360], [360, 14, 12, 540]], "3m mumunun kalan parçası: iki dilimin kesişimi");
  t.esit([saf.tek, saf.bosluk], [2, [0, 360]], "hizalı mumlar olduğu gibi; mumu olmayan süre atlanır");
  t.esit(saf.son, [12, 13, null], "son fiyat: en son kapanan mum");
  t.esit(saf.bir.slice(0, 5), [0, 10, 15, 7, 12], "parçalar tek muma birleşir");

  // ─── Sayfa ─────────────────────────────────────────────────────────────────
  const T0 = Date.UTC(2025, 1, 4, 10, 6) / 1000; // 3m sınırı; 15m mumunun (10:00) ortası
  const s = await ac(t, { [DEPO.konum]: { parite: "GBPUSD", zd: "3m", replay: true, saat: T0 }, [DEPO.defter]: { stratejiler: [], islemler: [] } });
  const bak = () => s.calistir(() => ({ zd: durum.zd, ani: replayAni(), saat: replaySaati(), fiyat: replaySonFiyat(), olusan: durum.olusan, son: mumSerisi.data().at(-1) }));
  const poz = () => s.calistir(() => { const c = cizimler().filter(pozMu).at(-1); return c ? { ...c } : null; });
  const gec = async (zd) => {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await s.bekleKosul((z) => durum.zd === z, { ad: `dilim ${zd}`, sure: 20000 }, zd);
    await s.kare(3);
  };
  const temizle = () => s.calistir(() => { for (const c of cizimler().filter(pozMu)) cizimler().splice(cizimler().indexOf(c), 1); cizimKaydet(); emirPaneli(); return null; });
  const kur = (tur, g, st, h) => s.calistir((tur, g, st, h) => {
    pozisyonAc(tur, null);
    const c = acikPozisyon();
    c.n[0].p = g ?? c.n[0].p; c.n[2].p = st; c.n[1].p = h;
    pozSinirla(c); cizimKaydet(); emirPaneli(true);
    return { ...c };
  }, tur, g, st, h);

  const ilk = await bak();
  t.esit([ilk.zd, ilk.ani, ilk.saat], ["3m", T0, T0], "başlangıç 3m 10:06");
  await kur("long", null, ilk.fiyat * 0.9, ilk.fiyat * 1.1);
  await gec("15m");
  let d = await bak();
  t.esit([d.ani, d.saat, d.fiyat], [T0, T0 - 360, ilk.fiyat], "15m: son kapanan mum 10:00'da biter, an ve son fiyat 10:06'da kalır");
  t.esit([d.son.time, d.son.close], [T0 - 360, ilk.fiyat], "15m: yarım mum grafikte, kapanışı son fiyat");
  const beklenen = await s.calistir((a) => { const m = window.VERI.GBPUSD_3m.filter((x) => x[0] >= a && x[0] < a + 360); return [Math.max(...m.map((x) => x[2])), Math.min(...m.map((x) => x[3]))]; }, T0 - 360);
  t.esit([d.son.high, d.son.low], beklenen, "yarım mum yalnız 10:06'ya kadarki fiyatları gösterir");
  t.esit((await poz()).durum, "acik", "işlem açık kalır");
  await gec("5m");
  d = await bak();
  t.esit([d.ani, d.saat, d.fiyat], [T0, T0 - 60, ilk.fiyat], "5m: an korunur");
  await gec("3m");
  d = await bak();
  t.esit([d.ani, d.saat, d.olusan], [T0, T0, null], "3m'ye dönünce aynı yer");
  await gec("1h");
  await s.calistir(() => { window.eskiSayfa = true; location.reload(); return null; });
  await s.bekleKosul(() => !window.eskiSayfa && typeof durum !== "undefined" && durum.zd === "1h" && !!durum.mumlar && !!acikPozisyon(), { ad: "yenilendi", sure: 20000 });
  await s.kare(3);
  d = await bak();
  t.esit([d.ani, d.fiyat, !!d.olusan], [T0, ilk.fiyat, true], "yenileyince işlem ve ulaşılmış an durur");
  t.esit((await depoOku(s, DEPO.konum)).saat, T0, "kayıtlı konum ulaşılmış an");
  await s.tus("ArrowRight");
  await s.kare(2);
  d = await bak();
  t.esit([d.ani, d.saat, (await poz()).bakildi, (await poz()).kilit], [T0 + 3240, T0 + 3240, T0 + 3240, true], "1h'te sonraki mum 11:00'de kapanır; işlem oraya kadar değerlendirildi");
  await temizle();

  // ─── Yanlış stop olmaz, gerçek stop kaçmaz ─────────────────────────────────
  // Aday: 15m mumunun ilk 6 dakikasının dibi, kalan 9 dakikanın dibinden aşağıda (ve tersi).
  const aday = await s.calistir(() => {
    const u = window.VERI.GBPUSD_3m, on = window.VERI.GBPUSD_15m, r = {};
    const bas = u.findIndex((m) => m[0] >= Date.UTC(2025, 1, 5) / 1000);
    for (let i = bas; i < bas + 5000 && !(r.once && r.sonra); i++) {
      if (u[i][0] % 900 || u[i + 4][0] !== u[i][0] + 720) continue;
      const p = u.slice(i, i + 5), x = Math.min(p[0][3], p[1][3]), y = Math.min(p[2][3], p[3][3], p[4][3]), k = p[1][4];
      const o = { t: p[2][0], stop: (x + y) / 2, kapanis: k };
      if (k - o.stop < k * 0.0006 || Math.abs(x - y) < 0.0002) continue;
      if (x < y) r.once ||= o; else r.sonra ||= o;
    }
    return r;
  });
  const konumla = async (an) => { await s.calistir((a) => yukleVeKonumla("GBPUSD", "3m", a), an); await s.kare(3); };
  for (const [ad, a, durumu] of [["dip girişten önce", aday.once, "acik"], ["dip girişten sonra", aday.sonra, "kapali"]]) {
    t.dogru(!!a, `${ad}: aday bulundu`);
    await konumla(a.t);
    await kur("long", null, a.stop, a.kapanis * 1.1);
    await gec("15m");
    await s.tus("ArrowRight");
    await s.kare(2);
    const c = await poz();
    t.esit([c.durum, c.neden ?? null], [durumu, durumu === "kapali" ? "stop" : null], `${ad}: 15m mumu ${durumu === "acik" ? "yanlış stop yazmaz" : "stopu yakalar"}`);
    if (durumu === "kapali") t.yakin(c.cikis, a.stop, 1e-9, "çıkış stop fiyatından");
    await temizle();
  }

  // Bekleyen limit emir: girişten önce görülen fiyat emri doldurmaz.
  const a = aday.once;
  await konumla(a.t);
  await kur("long", a.stop, a.stop * 0.95, a.kapanis * 1.1);
  await gec("15m");
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit((await poz()).bekliyor, true, "emirden önceki dip limit emri doldurmaz");
  await temizle();

  // 5m → 3m: 3m mumu 5m sınırını aşar (10:05; mum 10:03–10:06).
  await s.calistir((x) => yukleVeKonumla("GBPUSD", "5m", x), T0 - 60);
  await s.kare(3);
  const f5 = (await bak()).fiyat;
  await kur("short", null, f5 * 1.1, f5 * 0.9);
  await gec("3m");
  d = await bak();
  t.esit([d.ani, d.saat, d.fiyat], [T0 - 60, T0 - 180, f5], "5m → 3m: an 10:05'te kalır");
  // Üst dilimde açılan işlem ulaşılmış andaki fiyattan girer.
  await temizle();
  const c = await kur("long", null, f5 * 0.9, f5 * 1.1);
  t.esit([c.n[0].p, c.n[0].t, c.emir], [f5, T0 - 60, "piyasa"], "yarım mumdayken açılan işlem son fiyattan ve o andan");
  await s.ogeyeTikla("#geri");
  t.esit((await bak()).ani, T0 - 60, "işlem varken geri alınmaz");

  // Verisi olmayan dilim: 3m 2024-12-19'dan önce yok.
  await temizle();
  const eski = Date.UTC(2024, 5, 4, 10) / 1000;
  await s.calistir((x) => yukleVeKonumla("GBPUSD", "15m", x), eski);
  await s.kare(3);
  await kur("long", null, 0.9, 1.9);
  await s.ogeyeTikla('#zd-secici input[value="3m"]');
  await s.calistir(() => document.activeElement.blur());
  await s.kare(5);
  t.esit([(await bak()).zd, (await bak()).ani], ["15m", eski], "o tarihte verisi olmayan dilime geçilmez, işlem yerinde");
};
