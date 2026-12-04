"use strict";

// Tur 34: Quarterly Theory göstergesi (js/gosterge/quarterly.js). Döngü hesabı (NY saati), True Open fiyatı (grafiğin
// mumu ya da 15m), geleceği gizleme, dilim sınırları, menü.
const { ac, veriBekle, DEPO, replayKonumu } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: { parite: "BTCUSDT", zd: "15m", replay: false } });
  t.dogru(await s.calistir(() => typeof qtDongu === "function" && !!gosterge.bul("quarterly")), "gösterge kayıtlı");

  // ─── Döngüler (NY saniyesi) ───
  const d = await s.calistir(() => {
    const ny = (y, a, g, sa = 0, dk = 0) => Date.UTC(y, a, g, sa, dk) / 1000;
    const iso = (x) => new Date(x * 1000).toISOString().slice(0, 16);
    const c = (tur, x) => { const k = qtDongu(tur, x); return { s: k.s.map(iso), to: iso(k.to), toSon: iso(k.toSon) }; };
    return {
      seans: c("seans", ny(2024, 6, 30, 2)),
      seans2: c("seans", ny(2024, 6, 30, 19, 45)),
      gun: c("gun", ny(2024, 6, 30, 3)),
      gunAksam: c("gun", ny(2024, 6, 29, 20)),
      hafta: c("hafta", ny(2024, 6, 31, 10)),
      haftaPazar: c("hafta", ny(2024, 6, 28, 19)),
      ay: c("ay", ny(2024, 6, 31, 10)),
      ayBasi: c("ay", ny(2024, 7, 2, 10)),
      yil: c("yil", ny(2024, 4, 5)),
      yil2025: c("yil", ny(2025, 0, 2)),
    };
  });
  t.esit(d.seans, { s: ["2024-07-30T00:00", "2024-07-30T01:30", "2024-07-30T03:00", "2024-07-30T04:30", "2024-07-30T06:00"], to: "2024-07-30T01:30", toSon: "2024-07-30T06:00" }, "90 dk seans: Londra seansı, TSO 01:30");
  t.esit(d.seans2.to, "2024-07-30T19:30", "Asya seansının TSO'su 19:30");
  t.esit(d.gun, { s: ["2024-07-29T18:00", "2024-07-30T00:00", "2024-07-30T06:00", "2024-07-30T12:00", "2024-07-30T18:00"], to: "2024-07-30T00:00", toSon: "2024-07-30T18:00" }, "gün 18:00'de açılır, TDO 00:00");
  t.esit(d.gunAksam.to, "2024-07-30T00:00", "Pzt 20:00 Salı gününe aittir");
  t.esit(d.hafta, { s: ["2024-07-28T18:00", "2024-07-29T18:00", "2024-07-30T18:00", "2024-07-31T18:00", "2024-08-01T18:00"], to: "2024-07-29T18:00", toSon: "2024-08-02T18:00" }, "hafta Pzt–Prş, TWO Salı açılışı (Pzt 18:00), çizgi Cuma 18:00'e kadar");
  t.esit(d.haftaPazar.s[0], "2024-07-28T18:00", "Pazar 19:00 yeni haftanın Q1'i");
  t.esit(d.ay, { s: ["2024-06-30T18:00", "2024-07-07T18:00", "2024-07-14T18:00", "2024-07-21T18:00", "2024-08-04T18:00"], to: "2024-07-07T18:00", toSon: "2024-08-04T18:00" }, "Temmuz 2024: 1. Pzt 1 Tem, TMO 2. Pzt (8 Tem) açılışı");
  t.esit(d.ayBasi.s[0], "2024-06-30T18:00", "2 Ağu (ilk Pazartesiden önce) hâlâ Temmuz döngüsünde");
  t.esit(d.yil, { s: ["2023-12-31T18:00", "2024-03-31T18:00", "2024-06-30T18:00", "2024-09-30T18:00", "2024-12-31T18:00"], to: "2024-03-31T18:00", toSon: "2024-12-31T18:00" }, "2024: çeyrekler takvim, TYO Nisan'ın ilk Pzt'si (1 Nis)");
  t.esit(d.yil2025.to, "2025-04-06T18:00", "2025: TYO 7 Nisan Pazartesi açılışı");

  t.esit(await s.calistir(() => ["15m", "30m", "1h", "90m", "2h", "4h", "6h", "12h", "1D", "1W"].map((z) => qtOtoBant(z))),
    ["gun", "gun", "gun", "gun", "gun", "hafta", "hafta", "ay", "ay", "yil"], "otomatik bant dilime göre");
  t.esit(await s.calistir(() => QT_ACILISLAR.map((a) => ["15m", "30m", "1h", "2h", "4h", "12h", "1D", "1W"].filter((z) => qtDilimeUyar(a[2], z)).join(" "))),
    ["15m 30m", "15m 30m 1h 2h", "15m 30m 1h 2h 4h 12h", "15m 30m 1h 2h 4h 12h 1D", "15m 30m 1h 2h 4h 12h 1D 1W"], "True Open'lar çeyreği en az iki mum tutan dilimde");

  // ─── 15m grafik, kapalıyken boş; açınca TDO = NY 00:00 mumunun açılışı ───
  await veriBekle(s, "BTCUSDT", "15m");
  await s.calistir(() => diziyiGoster(durum.i - 500, durum.i));
  await s.kare(4);
  t.dogru(await s.calistir(() => !gosterge.acik("quarterly")), "varsayılan kapalı");
  await s.calistir(() => gosterge.acKapat("quarterly", true));
  await s.kare(3);
  const h15 = await s.calistir(() => {
    const h = qtHesap(), m = durum.mumlar;
    const tdo = h.acilislar.filter((c) => c.tanim[0] === "tdo").map((c) => {
      const j = Math.round(c.a);
      return { tam: Number.isInteger(c.a), ny: nySaati(durum.parite, m[j][0]) % 86400, fiyatAyni: m[j][1] === c.fiyat };
    });
    return { bant: h.bant, bantSayisi: h.bantlar.length, q: [...new Set(h.bantlar.map((b) => b.q))].sort(), tdo,
      two: h.acilislar.filter((c) => c.tanim[0] === "two").length,
      gelecek: [...h.bantlar, ...h.acilislar].filter((x) => x.b > durum.i + 1).length, ozet: gosterge.bul("quarterly").ozet(),
      suren: h.acilislar.filter((c) => c.suren).map((c) => [c.tanim[0], c.b === durum.i + 1]),
      eksen: qtEksenEtiketleri().map((e) => e.text().split(" ")[0]).sort() };
  });
  t.esit(h15.bant, "gun", "15m'de bantlar gün döngüsü");
  t.dogru(h15.bantSayisi >= 16 && h15.q.join() === "0,1,2,3", `dört çeyrek de var (${h15.bantSayisi} bant)`);
  t.dogru(h15.tdo.length >= 4 && h15.tdo.every((x) => x.tam && x.ny === 0 && x.fiyatAyni), `TDO NY 00:00 mumunun açılışı (${JSON.stringify(h15.tdo.slice(0, 3))})`);
  t.dogru(h15.two >= 1, "TWO çizgisi var");
  t.esit(h15.gelecek, 0, "hiçbir şey açılmış son mumu geçmiyor");
  t.esit(h15.ozet, "Gün · TDO · TWO", "satır özeti");
  // Tur 37: çizilen yalnız sürmekte olan döngünün True Open'ı (her türden en çok bir), sağ ucu açılmış son mumda.
  const surenTur = h15.suren.map((x) => x[0]);
  t.dogru(new Set(surenTur).size === surenTur.length && h15.suren.every((x) => x[1]) && surenTur.includes("two"),
    `yalnız sürmekte olan döngünün True Open'ı çizilir (${JSON.stringify(h15.suren)})`);
  t.esit(h15.eksen, surenTur.map((k) => k.toUpperCase()).sort(), "fiyat ekseninde yalnız sürenler");


  // ─── 1D: TDO ve TSO çizilmez, bilgi satırı söyler ───
  await s.calistir(() => qtAyarYaz({ tso: true, tmo: true }));
  await s.ogeyeTikla('#zd-secici input[value="1D"]');
  await veriBekle(s, "BTCUSDT", "1D");
  await s.calistir(() => diziyiGoster(durum.i - 200, durum.i));
  await s.kare(4);
  const h1d = await s.calistir(() => { const h = qtHesap(); return { bant: h.bant, turler: [...new Set(h.acilislar.map((c) => c.tanim[0]))].sort() }; });
  t.esit(h1d.bant, "ay", "1D'de bantlar ay döngüsü");
  t.esit(h1d.turler, ["tmo"], "1D'de yalnız TMO (TSO/TDO/TWO'nun çeyreği bir mumdan kısa)");
  await s.calistir(() => qtAyarYaz({ tso: false, tmo: false }));

  // ─── Menü: bant seçimi ve onay kutuları ayara yazılır ───
  await s.ogeyeTikla("#gostergeler");
  await s.kare(2);
  const menu = await s.calistir(() => !!document.querySelector("#qt-bant option[value='yok']") && document.querySelectorAll("[data-qt]").length);
  t.esit(menu, 6, "menüde bant seçimi ve altı onay kutusu");
  await s.calistir(() => { const r = document.querySelector("#qt-bant"); r.value = "yok"; r.dispatchEvent(new Event("change", { bubbles: true })); });
  t.esit(await s.calistir(() => [ayar.quarterly.bant, qtHesap().bantlar.length]), ["yok", 0], "Kapalı seçilince bant yok");
  await s.calistir(() => { const r = document.querySelector('[data-qt="q1"]'); r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); });
  t.esit(await s.calistir(() => ayar.quarterly.q1), true, "Q1 yüksek/düşük ayara yazıldı");
  await s.calistir(() => qtAyarYaz({ bant: "oto" }));

  // ─── Replay: gelecek görünmez ───
  await s.calistir((k) => localStorage.setItem("backtest-replay-konum", JSON.stringify(k)), { ...replayKonumu(), zd: "15m" });
  await s.yenile();
  await s.bekleKosul(() => typeof durum !== "undefined" && !!durum.mumlar, { ad: "veri", sure: 20000 });
  await s.bekleKosul(() => durum.replay, { ad: "replay" });
  await s.calistir(() => { gosterge.acKapat("quarterly", true); diziyiGoster(durum.i - 150, durum.i + 50); });
  await s.kare(4);
  const r = await s.calistir(() => {
    const h = qtHesap(), simdi = durum.mumlar[durum.i][0] + ZD[durum.zd];
    return {
      son: new Date(durum.mumlar[durum.i][0] * 1000).toISOString(),
      gelecek: [...h.bantlar, ...h.acilislar, ...h.q1].filter((x) => x.b > durum.i + 1).length,
      tdoGelecek: h.acilislar.filter((c) => durum.mumlar[Math.ceil(c.a)]?.[0] >= simdi).length,
      bant: h.bantlar.length, q1: h.q1.length,
    };
  });
  t.dogru(r.bant > 0 && r.q1 > 0, `replay'de bant ve Q1 çizgileri var (${JSON.stringify(r)})`);
  t.esit([r.gelecek, r.tdoGelecek], [0, 0], "replay'de hiçbir çizim açılmış son mumu geçmiyor");
  await s.ekranGoruntusu(t.cikti("quarterly-15m-replay.png"));

  // replay saati 10.01.2024 (kış)
  // ─── 2h, kış (NY 00:00 = 05:00 UTC, mum sınırı değil): TDO 15m verisinden ───
  await s.ogeyeTikla('#zd-secici input[value="2h"]');
  await veriBekle(s, "BTCUSDT", "2h");
  await s.calistir(() => diziyiGoster(durum.i - 70, durum.i + 5));
  await s.kare(4);
  await s.bekleKosul(() => !!window.VERI?.BTCUSDT_15m, { ad: "15m verisi istendi ve geldi", sure: 20000 });
  await s.kare(3);
  const h4 = await s.calistir(() => {
    const h = qtHesap(), ince = window.VERI.BTCUSDT_15m;
    const tdo = h.acilislar.filter((c) => c.tanim[0] === "tdo");
    return {
      bant: h.bant, tdoSayi: tdo.length,
      kesirli: tdo.every((c) => !Number.isInteger(c.a)),
      dogru: tdo.every((c) => {
        const tm = Math.round(durum.mumlar[Math.floor(c.a)][0] + (c.a % 1) * 7200);
        const k = ince.findIndex((x) => x[0] === tm);
        return k >= 0 && ince[k][1] === c.fiyat && nySaati("BTCUSDT", tm) % 86400 === 0;
      }),
    };
  });
  t.esit(h4.bant, "gun", "2h'de bantlar gün döngüsü");
  t.dogru(h4.tdoSayi >= 4 && h4.kesirli && h4.dogru, `kışın 2h'de TDO 05:00 UTC'deki 15m mumunun açılışı (${JSON.stringify(h4)})`);
  await s.ekranGoruntusu(t.cikti("quarterly-2h.png"));

  // 4h, kış: TWO (Pzt 18:00 NY = 23:00 UTC) 15m'den
  await s.ogeyeTikla('#zd-secici input[value="4h"]');
  await veriBekle(s, "BTCUSDT", "4h");
  await s.calistir(() => diziyiGoster(durum.i - 80, durum.i + 5));
  await s.kare(4);
  t.dogru(await s.calistir(() => { const tw = qtHesap().acilislar.filter((c) => c.tanim[0] === "two");
    return tw.length >= 2 && tw.every((c) => !Number.isInteger(c.a) && c.fiyat > 0); }), "4h'te TWO kesirli anda, 15m fiyatıyla");
  await s.ekranGoruntusu(t.cikti("quarterly-4h.png"));

  t.esit(s.hatalar.length, 0, `sayfa hatası yok ${JSON.stringify(s.hatalar.slice(0, 3))}`);
};
