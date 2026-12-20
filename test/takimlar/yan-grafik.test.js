"use strict";

// Yan grafik bölmeleri ve yerleşim (Tur 16, 16b; js/yan-grafik.js):
// Tek / İkili / Üçlü düzen seçimi, ayar.yerlesim kaydı ve yenilemede geri gelmesi, her bölmenin kendi LWC
// grafiği ve zaman dilimi seçicisi, omYanGorunum ile gelecek sızıntısı olmaması, mum/sonMum artımlı update
// (setData yok), geri() sonrası gelecek mum olmaması, parite değişimi, eksik veri mesajı, dar ekran (<1100 px),
// ana durum.i'nin ve oynatmanın bölmelerden etkilenmemesi, bölme patlatılınca ana oynatmanın sürmesi.
const fs = require("node:fs");
const path = require("node:path");
const { PENCERE, DEPO, SAAT, replayKonumu, ac, yenile, veriBekle, depoYaz, depoOku, hazirBekle, sec, gorunur, metin } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  await s.tema(false);
  await s.kare(3);

  const duzenSec = async (duzen) => {
    await s.ogeyeTikla("#yerlesim-dugme");
    await s.bekleKosul(() => !!document.querySelector(`#yerlesim-menu [data-yg-duzen]`), { ad: "yerleşim menüsü açıldı" });
    await s.ogeyeTikla(`#yerlesim-menu [data-yg-duzen="${duzen}"]`);
    await s.kare(3);
  };
  const zdSecBolme = async (indeks, zd) => {
    await s.ogeyeTikla(`.yg-bolme[data-yg-indeks="${indeks}"] .yg-zd[data-yg-zd="${zd}"]`);
    await s.kare(2);
  };
  const bolmeVeriBekle = (indeks, parite, zd, sayfa = s) =>
    sayfa.bekleKosul(
      (k, p, z) => {
        const b = ygDurum.bolmeler[k];
        return !!b && b.parite === p && b.veriZd === z && !b.pencereBos && b.mumSerisi.data().length > 0;
      },
      { ad: `bölme ${indeks} (${parite} ${zd})`, sure: 8000 },
      indeks,
      parite,
      zd,
    );

  // ─── 1. Varsayılan açılış: Tek düzen, hiçbir şey değişmez ─────────────────
  t.esit(await s.calistir(() => !!document.querySelector("#ust-araclar #yerlesim-dugme")), true, "Yerleşim düğmesi #ust-araclar içinde");
  t.esit(
    await s.calistir(() => [
      document.querySelector("#grafik-alan").getAttribute("data-yg"),
      document.querySelector("#yan-bolmeler").hidden,
      ygDurum.bolmeler.length,
    ]),
    [null, true, 0],
    "varsayılan düzen Tek: yan bölmeler gizli",
  );
  t.esit(await depoOku(s, DEPO.ayar), null, "varsayılan Tek düzende ayar.yerlesim depoya gereksiz yazılmaz");

  // ─── 2. İkili düzen: ana solda (~%62), bir yan bölme sağda (~%38) ─────────
  const gTek = await s.kutu("#grafik");
  await duzenSec("ikili");
  await bolmeVeriBekle(0, "BTCUSDT", "1D");
  await s.kare(3);

  const gIkili = await s.kutu("#grafik");
  const b0Ikili = await s.kutu('.yg-bolme[data-yg-indeks="0"]');
  const alanKutu = await s.kutu("#grafik-alan");
  t.esit(await s.calistir(() => [document.querySelector("#grafik-alan").dataset.yg, ygDurum.bolmeler.length]), ["ikili", 1], "İkili düzende 1 yan bölme");
  t.yakin(gIkili.w / alanKutu.w, 0.62, 0.02, "İkili düzende ana grafik ~%62 genişlikte");
  t.yakin(b0Ikili.w / alanKutu.w, 0.38, 0.02, "İkili düzende yan bölme ~%38 genişlikte");
  t.dogru(gIkili.x + gIkili.w <= b0Ikili.x + 1 && gIkili.w < gTek.w - 200, "ana grafik solda, yan bölme sağda ve kesişmiyor");
  t.esit((await depoOku(s, DEPO.ayar))?.yerlesim, { duzen: "ikili", zd: ["1D", "15m"] }, "İkili düzen ayara kaydedildi");

  // ─── 3. Üçlü düzen, zaman dilimi seçimi, ana dilimin soluk görünmesi ───────
  await duzenSec("uclu");
  await bolmeVeriBekle(0, "BTCUSDT", "1D");
  await bolmeVeriBekle(1, "BTCUSDT", "15m");
  await s.kare(3);

  const b0 = await s.kutu('.yg-bolme[data-yg-indeks="0"]');
  const b1 = await s.kutu('.yg-bolme[data-yg-indeks="1"]');
  t.esit(await s.calistir(() => [document.querySelector("#grafik-alan").dataset.yg, ygDurum.bolmeler.length]), ["uclu", 2], "Üçlü düzende 2 yan bölme");
  t.dogru(b1.y >= b0.y + b0.h - 1, "Üçlü düzende ikinci yan bölme birincinin altında");
  t.esit(
    await s.calistir(() => document.querySelector('.yg-bolme[data-yg-indeks="0"] .yg-zd[data-yg-zd="4h"]').classList.contains("yg-ayni")),
    true,
    "ana grafikle aynı zaman dilimi düğmesi soluk işaretli (.yg-ayni)",
  );

  // Ana dilim seçilebilir ama soluk; sonra 1h seçilip kaydedilir.
  await zdSecBolme(0, "4h");
  await bolmeVeriBekle(0, "BTCUSDT", "4h");
  t.esit((await depoOku(s, DEPO.ayar))?.yerlesim?.zd, ["4h", "15m"], "ana dilim de bölmede seçilebilir");

  await zdSecBolme(0, "1h");
  await bolmeVeriBekle(0, "BTCUSDT", "1h");
  t.esit((await depoOku(s, DEPO.ayar))?.yerlesim, { duzen: "uclu", zd: ["1h", "15m"] }, "düzen ve bölme zaman dilimi ayar.yerlesim'e kaydedildi");

  // ─── 4. Yenilemede düzen ve zaman dilimleri geri gelir ────────────────────
  const anaDurumOnce = await s.calistir(() => [durum.parite, durum.zd, durum.i, replaySaati()]);
  await yenile(s);
  await bolmeVeriBekle(0, "BTCUSDT", "1h");
  await bolmeVeriBekle(1, "BTCUSDT", "15m");
  t.esit(
    await s.calistir(() => [
      document.querySelector("#grafik-alan").dataset.yg,
      ygDurum.bolmeler.map((b) => b.zd),
      durum.parite,
      durum.zd,
      durum.i,
      replaySaati(),
    ]),
    ["uclu", ["1h", "15m"], ...anaDurumOnce],
    "yenilemede Üçlü düzen ve zaman dilimleri geri gelir; ana durum etkilenmez",
  );

  // ─── 5. Oluşan mum + artımlı update (setData yok) + gelecek sızıntısı yok ──
  // 4h ana grafikte 1 mum ileri → 1D (oluşan mum) ve 15m (kapanan mumlar) yalnız update ile ilerlemeli.
  await zdSecBolme(0, "1D");
  await bolmeVeriBekle(0, "BTCUSDT", "1D");
  await s.kare(2);

  // Ana grafik 1 mum ilerlerse (SAAT + 4h) 1D içinde yeni oluşan mum görünür/güncellenir, 15m'de yeni mumlar eklenir.
  await s.calistir(() => {
    window.__ygSayac = { setData: 0, update: 0 };
    for (const b of ygDurum.bolmeler) {
      const s0 = b.mumSerisi.setData.bind(b.mumSerisi);
      const u0 = b.mumSerisi.update.bind(b.mumSerisi);
      b.mumSerisi.__s0 = s0;
      b.mumSerisi.__u0 = u0;
      b.mumSerisi.setData = (d) => { window.__ygSayac.setData++; return s0(d); };
      b.mumSerisi.update = (d) => { window.__ygSayac.update++; return u0(d); };
    }
  });
  const iBas = await s.calistir(() => durum.i);
  for (let k = 0; k < 3; k++) await s.tus("ArrowRight");
  await s.kare(3);

  const ilerlemeSonrasi = await s.calistir(() => {
    const elleHesapla = (ana, i, anaZd, yan, yanZd) => {
      const saat = ana[i][0] + anaZd;
      let son = -1;
      for (let k = 0; k < yan.length && yan[k][0] + yanZd <= saat; k++) son = k;
      let olusan = null;
      if (yanZd > anaZd) {
        const b = (Math.floor(saat / yanZd) * yanZd === saat ? Math.floor(saat / yanZd) - 1 : Math.floor(saat / yanZd)) * yanZd;
        if (son < 0 || yan[son][0] !== b) {
          const parcalar = [];
          for (let k = 0; k <= i; k++) if (ana[k][0] >= b && ana[k][0] + anaZd <= saat) parcalar.push(ana[k]);
          if (parcalar.length) {
            const hacimli = parcalar.filter((m) => m[5] > 0), baz = hacimli.length ? hacimli : parcalar;
            let h = -Infinity, l = Infinity, vol = 0;
            for (const m of baz) { if (m[2] > h) h = m[2]; if (m[3] < l) l = m[3]; }
            for (const m of parcalar) vol += m[5];
            olusan = [b, baz[0][1], h, l, baz.at(-1)[4], vol];
          }
        }
      }
      return { son, olusan, mum: olusan || (son >= 0 ? yan[son] : null), saat };
    };
    const kontrol = ygDurum.bolmeler.map((b) => {
      const veri = b.mumSerisi.data(), hacim = b.hacimSerisi.data();
      const beklenen = elleHesapla(durum.mumlar, durum.i, ZD[durum.zd], b.yan, ZD[b.zd]);
      const sonNokta = veri.at(-1), sonHacim = hacim.at(-1)?.value ?? null;
      return {
        zd: b.zd,
        sonMum: sonNokta ? [sonNokta.time, sonNokta.open, sonNokta.high, sonNokta.low, sonNokta.close] : null,
        sonHacim,
        beklMum: beklenen.mum ? beklenen.mum.slice(0, 5) : null,
        beklHacim: beklenen.mum ? beklenen.mum[5] : null,
        sonKapananSinir: beklenen.son >= 0 ? b.yan[beklenen.son][0] + ZD[b.zd] <= beklenen.saat : false,
      };
    });
    return { i: durum.i, sayac: window.__ygSayac, kontrol };
  });
  t.esit(ilerlemeSonrasi.i, iBas + 3, "ana grafik 3 mum ilerledi");
  t.esit(ilerlemeSonrasi.sayac.setData, 0, "mum ilerlerken yan bölmelerde tam setData çağrılmaz");
  t.dogru(ilerlemeSonrasi.sayac.update >= 6, `mum ilerlerken yan bölmeler update ile güncellenir (${ilerlemeSonrasi.sayac.update})`);
  for (const k of ilerlemeSonrasi.kontrol) {
    t.esit([k.sonMum, k.sonKapananSinir], [k.beklMum, true], `${k.zd}: son mum ana diziden elle hesapla birebir aynı ve gelecek sızmıyor`);
    t.yakin(k.sonHacim, k.beklHacim, Math.max(1e-6, Math.abs(k.beklHacim) * 1e-6), `${k.zd}: son mum hacmi elle hesapla aynı`);
  }

  // ─── 6. geri() sonrası bölmede gelecek mum yok ────────────────────────────
  const ucuncuMum = await s.calistir(() => {
    for (const b of ygDurum.bolmeler) {
      if (b.mumSerisi.__s0) { b.mumSerisi.setData = b.mumSerisi.__s0; b.mumSerisi.update = b.mumSerisi.__u0; }
    }
    return durum.mumlar[durum.i].slice(0, 6);
  });
  await s.tus("ArrowLeft");
  await s.kare(2);
  const geriSonrasi = await s.calistir((geriAlinan) => {
    const elleHesapla = (ana, i, anaZd, yan, yanZd) => {
      const saat = ana[i][0] + anaZd;
      let son = -1;
      for (let k = 0; k < yan.length && yan[k][0] + yanZd <= saat; k++) son = k;
      let olusan = null;
      if (yanZd > anaZd) {
        const b = (Math.floor(saat / yanZd) * yanZd === saat ? Math.floor(saat / yanZd) - 1 : Math.floor(saat / yanZd)) * yanZd;
        if (son < 0 || yan[son][0] !== b) {
          const parcalar = [];
          for (let k = 0; k <= i; k++) if (ana[k][0] >= b && ana[k][0] + anaZd <= saat) parcalar.push(ana[k]);
          if (parcalar.length) {
            const hacimli = parcalar.filter((m) => m[5] > 0), baz = hacimli.length ? hacimli : parcalar;
            let h = -Infinity, l = Infinity, vol = 0;
            for (const m of baz) { if (m[2] > h) h = m[2]; if (m[3] < l) l = m[3]; }
            for (const m of parcalar) vol += m[5];
            olusan = [b, baz[0][1], h, l, baz.at(-1)[4], vol];
          }
        }
      }
      return { son, olusan, mum: olusan || (son >= 0 ? yan[son] : null), saat };
    };
    const onceki = ygDurum.bolmeler.map((b) => ({
      zd: b.zd,
      zdSure: ZD[b.zd],
      son: b.mumSerisi.data().at(-1),
      hacim: b.hacimSerisi.data().at(-1)?.value ?? null,
      bekl: elleHesapla(durum.mumlar, durum.i, ZD[durum.zd], b.yan, ZD[b.zd]),
    }));
    // Gelecekteki açılmamış mumu aşırı boz: kurulum sonrası yan bölmelerin son noktası değişmemeli
    const sakli = durum.mumlar[durum.i + 1];
    durum.mumlar[durum.i + 1] = [sakli[0], 999990, 999999, 1, 999995, 999999];
    olay.yay("kurulum");
    const sonraki = ygDurum.bolmeler.map((b) => b.mumSerisi.data().at(-1));
    durum.mumlar[durum.i + 1] = sakli;
    olay.yay("kurulum");
    return { i: durum.i, geriAlinan, onceki, sonraki };
  }, ucuncuMum);
  t.esit(geriSonrasi.i, iBas + 2, "geri() sonrası ana grafik bir mum geri döndü");
  for (let k = 0; k < geriSonrasi.onceki.length; k++) {
    const b = geriSonrasi.onceki[k], son = b.son, bekl = b.bekl.mum;
    t.esit(
      [son.time, son.open, son.high, son.low, son.close],
      bekl.slice(0, 5),
      `geri() sonrası ${b.zd} bölmesi elle hesapla birebir aynı`,
    );
    t.yakin(b.hacim, bekl[5], Math.max(1e-6, Math.abs(bekl[5]) * 1e-6), `geri() sonrası ${b.zd} hacmi geri alınan mumu içermiyor`);
    t.esit(geriSonrasi.sonraki[k], son, `geri() sonrası gelecekteki mum bozulsa da ${b.zd} bölmesi değişmez`);
    t.dogru(
      b.bekl.olusan ? son.time < b.bekl.saat : son.time + b.zdSure <= b.bekl.saat,
      `geri() sonrası ${b.zd} son noktası replaySaatini geçmiyor`,
    );
  }

  // ─── 7. Parite değişince bölmeler yeni pariteyle yenilenir ────────────────
  await sec(s, "#parite", "ETHUSDT");
  await veriBekle(s, "ETHUSDT", "4h");
  await bolmeVeriBekle(0, "ETHUSDT", "1D");
  await bolmeVeriBekle(1, "ETHUSDT", "15m");
  t.dogru(
    await s.calistir(() => ygDurum.bolmeler.every((b) => b.parite === "ETHUSDT" && b.mumSerisi.data().at(-1)?.close < 10000)),
    "parite ETHUSDT olunca yan bölmeler ETH verisiyle yenilenir",
  );

  // BTCUSDT'ye dön
  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "4h");
  await bolmeVeriBekle(0, "BTCUSDT", "1D");
  await bolmeVeriBekle(1, "BTCUSDT", "15m");

  // Parite değişimi yarışı: SOLUSDT_1D henüz yüklenmeden ArrowRight basılınca bölme 0 eski BTC mumlarının üstüne yazmaz
  await s.calistir(() => {
    window.__asilVeriYaris = veriYukle;
    window.__sol1dCoz = null;
    delete window.VERI.SOLUSDT_1D;
    veriYukle = (p, z) => {
      if (p === "SOLUSDT" && z === "1D") return new Promise((coz) => { window.__sol1dCoz = coz; });
      return window.__asilVeriYaris(p, z);
    };
  });
  await sec(s, "#parite", "SOLUSDT");
  await veriBekle(s, "SOLUSDT", "4h");
  await s.kare(2);
  t.esit(
    await s.calistir(() => {
      const b0 = ygDurum.bolmeler[0];
      return [b0.parite, b0.yan, b0.mumSerisi.data().length];
    }),
    [null, null, 0],
    "parite değişince yeni veri gelmeden eski paritenin mumları temizlenir",
  );
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit(
    await s.calistir(() => [ygDurum.bolmeler[0].parite, ygDurum.bolmeler[0].mumSerisi.data().length]),
    [null, 0],
    "yeni paritenin yan verisi beklenirken ArrowRight eski paritenin üstüne yeni mum yazmaz",
  );
  await s.calistir(() => {
    veriYukle = window.__asilVeriYaris;
    return window.__asilVeriYaris("SOLUSDT", "1D").then((d) => window.__sol1dCoz(d));
  });
  await bolmeVeriBekle(0, "SOLUSDT", "1D");
  await bolmeVeriBekle(1, "SOLUSDT", "15m");

  // BTCUSDT'ye dön
  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "4h");
  await bolmeVeriBekle(0, "BTCUSDT", "1D");
  await bolmeVeriBekle(1, "BTCUSDT", "15m");

  // ─── 8. Eksik veri (verinin başından önce) ve veriYukle hatası / yarışı ───
  // 15m verisinin ilk kapanışından eski bir tarihte 15m bölmesi "Bu tarihte bu zaman diliminin verisi yok" göstermeli,
  // ana grafik (4h) oynatması ise etkilenmeden devam etmelidir.
  await s.calistir(() => {
    window.__asil15m = window.VERI.BTCUSDT_15m;
    window.VERI.BTCUSDT_15m = window.__asil15m.slice(-100);
    ygDurum.bolmeler[1].yan = null;
    replayBaslat(durum.mumlar.length - 2000);
  });
  await bolmeVeriBekle(0, "BTCUSDT", "1D");
  await s.kare(3);
  t.esit(await metin(s, '.yg-bolme[data-yg-indeks="1"] .yg-mesaj'), "Bu tarihte bu zaman diliminin verisi yok", "eksik tarihte yan bölmede uyarı mesajı");
  t.esit(await gorunur(s, '.yg-bolme[data-yg-indeks="1"] .yg-mesaj'), true, "eksik veri mesajı bölmede görünür");
  const iErken = await s.calistir(() => durum.i);
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit(await s.calistir(() => durum.i), iErken + 1, "yan bölmede veri yokken ana grafik oynamaya devam eder");

  // Replay bitince en yeni ana geçer: 15m verisi tekrar dolar ve mesaj kalkar.
  await s.calistir(() => {
    window.VERI.BTCUSDT_15m = window.__asil15m;
    ygDurum.bolmeler[1].yan = null;
  });
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay, { ad: "replay bitti" });
  await bolmeVeriBekle(1, "BTCUSDT", "15m");
  await s.kare(2);
  t.esit(await gorunur(s, '.yg-bolme[data-yg-indeks="1"] .yg-mesaj'), false, "replay bitince bölme en yeni ana döner, uyarı kalkar");

  // veriYukle hatası ve eski yavaş cevabın yok sayılması (yarış koruması)
  await s.calistir(() => {
    window.__asilVeriYukle = veriYukle;
    window.__yavasCoz = null;
    veriYukle = (p, z) => {
      if (p === "BTCUSDT" && z === "1h") return new Promise((coz) => { window.__yavasCoz = coz; });
      if (p === "BTCUSDT" && z === "4h") return Promise.reject(new Error("test dosya yok"));
      return window.__asilVeriYukle(p, z);
    };
    delete window.VERI.BTCUSDT_1h;
    delete window.VERI.BTCUSDT_4h;
  });
  await zdSecBolme(0, "1h"); // yavaş Promise beklemede
  await zdSecBolme(0, "4h"); // hemen reddeder
  await s.bekleKosul(() => document.querySelector('.yg-bolme[data-yg-indeks="0"] .yg-mesaj')?.textContent === "Veri dosyası yok", { ad: "dosya yok mesajı" });
  await s.calistir(() => window.__yavasCoz?.(window.VERI.BTCUSDT_1D)); // eski kuşak cevabı geldi
  await s.kare(2);
  t.esit(
    await metin(s, '.yg-bolme[data-yg-indeks="0"] .yg-mesaj'),
    "Veri dosyası yok",
    "eski veriYukle cevabı daha yeni kurulumdan sonra gelirse yok sayılır",
  );
  await s.calistir(() => { veriYukle = window.__asilVeriYukle; });
  await zdSecBolme(0, "1D");
  await bolmeVeriBekle(0, "BTCUSDT", "1D");

  // ─── 9. Tema olayı yan bölmeleri yeniden boyar ─────────────────────────────
  await s.tema(true);
  await s.bekle(50);
  await s.kare(3);
  t.esit(
    await s.calistir(() => ygDurum.bolmeler.map((b) => b.grafik.options().layout.background.color)),
    ["#0c0c0d", "#0c0c0d"],
    "koyu tema yan bölmelere uygulanır",
  );
  await s.tema(false);
  await s.bekle(50);
  await s.kare(3);
  t.esit(
    await s.calistir(() => ygDurum.bolmeler.map((b) => b.grafik.options().layout.background.color)),
    ["#ffffff", "#ffffff"],
    "açık tema yan bölmelere uygulanır",
  );

  // ─── 10. Dar ekran (< 1100 px): bölmeler gizli, düğme soluk + ipucu ────────
  await s.boyut(1050, 768);
  await s.kare(3);
  t.esit(
    await s.calistir(() => [
      document.querySelector("#yan-bolmeler").hidden,
      getComputedStyle(document.querySelector("#yan-bolmeler")).display,
      document.querySelector("#yerlesim-dugme").getAttribute("aria-disabled"),
      /1100 px/.test(document.querySelector("#yerlesim-dugme").dataset.ek || ""),
      ygDurum.bolmeler.length,
    ]),
    [true, "none", "true", true, 0],
    "dar ekranda (<1100 px) yan bölmeler gizlenir, düğme soluk ve nedeni ipucunda",
  );
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.kare(2);
  t.esit(await s.calistir(() => !!document.querySelector("#yerlesim-menu")), false, "dar ekranda Yerleşim düğmesi menü açmaz");
  await s.boyut(1680, 980);
  await s.kare(3);
  await bolmeVeriBekle(0, "BTCUSDT", "1D");
  await bolmeVeriBekle(1, "BTCUSDT", "15m");
  t.esit(await s.calistir(() => ygDurum.bolmeler.length), 2, "ekran genişleyince kayıtlı Üçlü düzen geri gelir");

  await s.ogeyeTikla("#yerlesim-dugme");
  await s.ogeyeTikla('#yerlesim-menu input[name="yg-yon"][value="dikey"]');
  await s.ogeyeTikla(".yg-imlec-esle");
  await s.ogeyeTikla(".yg-olcek-esle");
  await s.tus("Escape");
  await s.kare(3);
  const dikeyAna = await s.kutu("#grafik"), dikeyYan = await s.kutu("#yan-bolmeler");
  t.dogru(dikeyAna.y + dikeyAna.h <= dikeyYan.y + 1, "üst üste düzende yan grafikler ana grafiğin altında");
  const ayirac = await s.kutu("#yg-ayirac");
  await s.surukle(ayirac.ox, ayirac.oy, ayirac.ox, ayirac.oy + 220);
  t.esit((await depoOku(s, DEPO.ayar)).yerlesim.anaOran, 80, "dikey sürükleme oranı %80'de sınırlar");
  await s.ogeyeTikla("#yg-ayirac");
  await s.tus("ArrowUp");
  t.esit((await depoOku(s, DEPO.ayar)).yerlesim.anaOran, 78, "klavye ayıracı taşır");
  const yeniAyirac = await s.kutu("#yg-ayirac");
  await s.ciftTikla(yeniAyirac.ox, yeniAyirac.oy);
  const yerlesim = (await depoOku(s, DEPO.ayar)).yerlesim;
  t.esit([yerlesim.yon, yerlesim.anaOran, yerlesim.imlecEsle, yerlesim.olcekEsle],
    ["dikey", 62, false, true], "çift tık oranı sıfırlar, yön ve eşleme tercihleri kaydedilir");
  // Yatay yerleşimde ayıraç sürükleme (%35 alt sınır) ve klavye (ArrowRight).
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.ogeyeTikla('#yerlesim-menu input[name="yg-yon"][value="yatay"]');
  await s.tus("Escape");
  await s.kare(3);
  const yatayAyirac = await s.kutu("#yg-ayirac");
  await s.surukle(yatayAyirac.ox, yatayAyirac.oy, yatayAyirac.ox - 700, yatayAyirac.oy);
  t.esit((await depoOku(s, DEPO.ayar)).yerlesim.anaOran, 35, "yatay sürükleme oranı %35'te sınırlar");
  await s.ogeyeTikla("#yg-ayirac");
  await s.tus("ArrowRight");
  t.esit((await depoOku(s, DEPO.ayar)).yerlesim.anaOran, 37, "yatay yerleşimde ArrowRight ayıracı sağa taşır");
  // imlecEsle: false iken karşı grafiğe setCrosshairPosition gönderilmez.
  const imlecKapaliSonuc = await s.calistir(() => {
    const yan = ygDurum.bolmeler[0].grafik;
    let cagri = 0;
    const eski = yan.setCrosshairPosition.bind(yan);
    yan.setCrosshairPosition = (...a) => { cagri++; return eski(...a); };
    ygImlecYay(grafik, { time: durum.mumlar[durum.i][0], point: { x: 100, y: 100 } }, mumSerisi);
    yan.setCrosshairPosition = eski;
    return cagri;
  });
  t.esit(imlecKapaliSonuc, 0, "imlecEsle kapalıyken karşı grafiğe imleç gönderilmez");
  // Tekrar dikey + çift tık ile testin kalanıyla uyumlu duruma getir.
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.ogeyeTikla('#yerlesim-menu input[name="yg-yon"][value="dikey"]');
  await s.tus("Escape");
  await s.kare(2);
  const dikeyTekrar = await s.kutu("#yg-ayirac");
  await s.ciftTikla(dikeyTekrar.ox, dikeyTekrar.oy);
  await s.calistir(() => {
    ayar.gorunum = {
      ortak: { eksenBoyut: 15, artiBoyut: 3 },
      light: { dikey: false, yatayRenk: "#abcdef" },
    };
    temaUygula();
  });
  await s.kare(4);
  const gorunumEsleme = await s.calistir(() => {
    const yan = ygDurum.bolmeler[0].grafik, ana = grafik.options(), secenek = yan.options();
    return [
      secenek.layout.fontSize,
      secenek.grid.vertLines.visible,
      secenek.grid.horzLines.color,
      secenek.crosshair.vertLine.width,
      JSON.stringify(yan.priceScale("right").getVisibleRange()) === JSON.stringify(grafik.priceScale("right").getVisibleRange()),
      ana.layout.fontSize,
    ];
  });
  t.esit(gorunumEsleme, [15, false, "#abcdef", 3, true, 15], "yan grafik görünümü ve eşlenmiş fiyat aralığı ana grafiği izler");
  // olcekEsle kapatılınca yan bölmede autoScale yeniden açılır.
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.ogeyeTikla(".yg-olcek-esle");
  await s.tus("Escape");
  await s.kare(2);
  t.esit(await s.calistir(() => ygDurum.bolmeler[0].grafik.priceScale("right").options().autoScale), true, "olcekEsle kapatılınca autoScale açılır");
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.ogeyeTikla(".yg-olcek-esle");
  await s.tus("Escape");
  await yenile(s);
  await bolmeVeriBekle(0, "BTCUSDT", "1D");
  t.esit(await s.calistir(() => [$("#grafik-alan").dataset.ygYon, ygDurum.imlecEsle, ygDurum.olcekEsle]),
    ["dikey", false, true], "yön ve eşleme yenilemede geri gelir");
  // Bozuk ayar.yerlesim değerleri varsayılanlara döner.
  t.esit(await s.calistir(() => {
    const eski = ayar.yerlesim;
    ayar.yerlesim = { duzen: "ikili", zd: ["1D", "15m"], yon: "x", anaOran: 999, imlecEsle: "yok", olcekEsle: "evet" };
    const sonuc = ygAyarOku();
    ayar.yerlesim = eski;
    return [sonuc.yon, sonuc.anaOran, sonuc.imlecEsle, sonuc.olcekEsle];
  }), ["yatay", 62, true, false], "bozuk ayar.yerlesim değerleri varsayılanlara döner");

  // ygYerlesimUygula: tüm yerleşim alanlarını tek çağrıyla uygular; eksik alanlarda varsayılana döner.
  await s.calistir(() => {
    ygYerlesimUygula({ duzen: "ikili", zd: ["1h", "15m"], yon: "dikey", anaOran: 45, imlecEsle: false, olcekEsle: true });
  });
  await bolmeVeriBekle(0, "BTCUSDT", "1h");
  await s.kare(3);
  t.esit(await s.calistir(() => {
    const alan = document.querySelector("#grafik-alan");
    return [alan.dataset.yg, alan.dataset.ygYon, alan.style.getPropertyValue("--yg-ana-pay"),
      ygDurum.anaOran, ygDurum.imlecEsle, ygDurum.olcekEsle];
  }), ["ikili", "dikey", "45%", 45, false, true], "ygYerlesimUygula tüm yerleşim alanlarını uygular");
  t.esit((await depoOku(s, DEPO.ayar))?.yerlesim,
    { duzen: "ikili", zd: ["1h", "15m"], yon: "dikey", imlecEsle: false, olcekEsle: true, anaOran: 45 },
    "ygYerlesimUygula ayar.yerlesim'e kaydeder");
  await s.ogeyeTikla("#yerlesim-dugme");
  await s.kare(1);
  t.esit(await s.calistir(() => [
    document.querySelector('#yerlesim-menu input[name="yg-yon"][value="dikey"]').checked,
    document.querySelector(".yg-imlec-esle").checked,
    document.querySelector(".yg-olcek-esle").checked,
  ]), [true, false, true], "yerleşim menüsü ygYerlesimUygula durumunu yansıtır");
  await s.tus("Escape");
  await s.kare(1);
  await s.calistir(() => { ygYerlesimUygula({ duzen: "ikili", zd: ["1D", "15m"] }); });
  await bolmeVeriBekle(0, "BTCUSDT", "1D");
  await s.kare(2);
  t.esit(await s.calistir(() => [
    document.querySelector("#grafik-alan").dataset.ygYon,
    ygDurum.anaOran,
    ygDurum.imlecEsle,
    ygDurum.olcekEsle,
    ygDurum.bolmeler[0].grafik.priceScale("right").options().autoScale,
  ]), ["yatay", 62, true, false, true], "eski yerleşim kaydı varsayılanlarla açılır ve autoScale geri gelir");

  // ─── 11. Gerçek senaryo: omYanGorunum yoksa modül yine yüklenir ve mesaj gösterir ─
  t.esit(s.hatalar, [], "ana test bölümünde sayfada hata yok");
  await s.kapat();

  const html = fs.readFileSync(path.join(t.kok, "replay.html"), "utf8").replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="../../">');
  const omSatiri = '<script src="js/hesap/olusan-mum.js" data-modul="olusan-mum"></script>';
  fs.writeFileSync(t.cikti("replay-om-yok.html"), html.replace(omSatiri, ""));
  const sYok = await t.sayfa("test/cikti/replay-om-yok.html", PENCERE);
  await depoYaz(sYok, {
    [DEPO.konum]: replayKonumu(),
    [DEPO.ayar]: { yerlesim: { duzen: "ikili", zd: ["1D", "15m"] } },
  });
  await sYok.yenile();
  await hazirBekle(sYok);
  t.esit(await sYok.calistir(() => eksikModuller()), [], "olusan-mum olmadan da yan-grafik modülü hazır olur");
  t.esit(
    await metin(sYok, '.yg-bolme[data-yg-indeks="0"] .yg-mesaj'),
    "Oluşan mum hesabı yüklenemedi.",
    "omYanGorunum tanımsızsa modül patlamaz, bölmede mesaj gösterir",
  );
  t.esit(sYok.hatalar, [], "olusan-mum yokken yan-grafik sayfada hata üretmez");
  await sYok.kapat();

  // ─── 12. Bölme patlatma dayanıklılığı: tek bölme hata verirse ana sürer ───
  const s2 = await ac(t, {
    [DEPO.konum]: replayKonumu(),
    [DEPO.ayar]: { yerlesim: { duzen: "uclu", zd: ["1D", "15m"] } },
  });
  await bolmeVeriBekle(0, "BTCUSDT", "1D", s2);
  await bolmeVeriBekle(1, "BTCUSDT", "15m", s2);
  const iPatlak = await s2.calistir(() => durum.i);
  await s2.calistir(() => {
    ygDurum.bolmeler[0].mumSerisi.update = () => { throw new Error("test patlak bölme"); };
  });
  await s2.tus("ArrowRight");
  await s2.kare(2);
  t.esit(await s2.calistir(() => durum.i), iPatlak + 1, "bölme 0 patlasa da ana grafik ilerler");
  t.esit(
    await metin(s2, '.yg-bolme[data-yg-indeks="0"] .yg-mesaj'),
    "Bu bölme güncellenirken hata oluştu.",
    "patlayan bölmede hata mesajı çıkar",
  );
  t.dogru(
    await s2.calistir(() => hatalar.some((h) => h.modul === "yan-grafik" && h.mesaj.includes("test patlak bölme"))),
    "bölme hatası yan-grafik modülü adına kaydedilir",
  );
  t.dogru(
    await s2.calistir(() => ygDurum.bolmeler[1].mumSerisi.data().length > 0 && document.querySelector('.yg-bolme[data-yg-indeks="1"] .yg-mesaj').hidden),
    "diğer yan bölme etkilenmeden çalışmaya devam eder",
  );

  // Kısa otomatik oynatma (8×) da sürer
  await s2.calistir(() => { const h = document.querySelector("#hiz"); h.value = "4"; h.dispatchEvent(new Event("input", { bubbles: true })); });
  await s2.tus(" ");
  await s2.bekle(350);
  await s2.tus(" ");
  t.dogru((await s2.calistir(() => durum.i)) > iPatlak + 2, "patlak bölmeye rağmen ana otomatik oynatma sürer");
  await s2.kapat();

  // ─── 16c: kör seansta bölmede tarih yok; artı imleci yayma ───────────────
  const s3 = await ac(t, { [DEPO.konum]: replayKonumu() });
  await s3.kare(3);
  await s3.calistir(() => { ayar.yerlesim = { duzen: "ikili", zd: ["1D", "15m"] }; ayarKaydet(); });
  await s3.ogeyeTikla("#yerlesim-dugme");
  await s3.bekleKosul(() => !!document.querySelector("#yerlesim-menu [data-yg-duzen]"), { ad: "menü (s3)" });
  await s3.ogeyeTikla('#yerlesim-menu [data-yg-duzen="ikili"]');
  await bolmeVeriBekle(0, "BTCUSDT", "1D", s3);
  const yanEksen = () => s3.calistir(() => {
    const b = ygDurum.bolmeler[0], o = b.grafik.options(), son = b.mumSerisi.data().at(-1).time;
    return { tik: [0, 1, 2].map((tur) => o.timeScale.tickMarkFormatter(son, tur, "tr-TR")), imlec: o.localization.timeFormatter(son) };
  });
  let ye = await yanEksen();
  t.esit(ye.tik, [null, null, null], "kör kapalıyken bölme ekseni kütüphanenin biçiminde");
  t.dogru(/\d{4}/.test(ye.imlec), `kör kapalıyken bölme imlecinde yıl var (${ye.imlec})`);
  await s3.calistir(() => { korDurum.rastgele = () => 0.5; });
  await s3.ogeyeTikla("#kor-dugme");
  await s3.bekleKosul(() => korAcik() && ygDurum.bolmeler[0]?.mumSerisi.data().length > 0, { ad: "kör seans + bölme" });
  await bolmeVeriBekle(0, "BTCUSDT", "1D", s3);
  ye = await yanEksen();
  const TARIH = /\d{2}\.\d{2}(\.\d{4})?|\b(19|20)\d{2}\b/;
  t.dogru(ye.tik.every((x) => typeof x === "string" && !TARIH.test(x)), `kör seansta bölme ekseninde tarih yok (${ye.tik.join(", ")})`);
  t.dogru(!TARIH.test(ye.imlec) && /^(Paz|Pzt|Sal|Çar|Per|Cum|Cmt)$/.test(ye.imlec), `kör seansta 1D bölme imleci yalnız gün adı (${ye.imlec})`);
  const imlec = await s3.calistir(() => {
    const t0 = durum.mumlar[durum.i][0];
    let hata = null;
    try {
      ygImlecYay(grafik, { time: t0, point: { x: 100, y: 100 } }, mumSerisi);
      ygImlecYay(ygDurum.bolmeler[0].grafik, { time: ygDurum.bolmeler[0].mumSerisi.data().at(-1).time, point: { x: 50, y: 50 } }, ygDurum.bolmeler[0].mumSerisi);
      ygImlecYay(grafik, {}, mumSerisi);
    } catch (e) { hata = String(e); }
    return { hata, yayiyor: ygImlecYayiyor, yanHata: hatalar.filter((h) => h.modul === "yan-grafik").length };
  });
  t.esit(imlec, { hata: null, yayiyor: false, yanHata: 0 }, "imleç anadan bölmeye, bölmeden anaya ve temizlemede hatasız yayılır");

  // Kör seansta eksik veri mesajı tarihi ele vermez ("Bu bölmede veri yok"), kör bitince normale döner
  await s3.calistir(() => {
    window.__asil1dKor = window.VERI.BTCUSDT_1D;
    window.VERI.BTCUSDT_1D = window.__asil1dKor.slice(-2);
    ygDurum.bolmeler[0].dosyaYan = null;
    ygDurum.bolmeler[0].yan = null;
    olay.yay("kurulum");
  });
  await s3.kare(3);
  t.esit(await metin(s3, '.yg-bolme[data-yg-indeks="0"] .yg-mesaj'), "Bu bölmede veri yok", "kör seansta eksik veri mesajı nötr");
  await s3.ogeyeTikla("#kor-dugme");
  await s3.bekleKosul(() => !korAcik(), { ad: "kör bitti (s3)" });
  await s3.kare(2);
  t.esit(await metin(s3, '.yg-bolme[data-yg-indeks="0"] .yg-mesaj'), "Bu tarihte bu zaman diliminin verisi yok", "kör bitince normal eksik veri mesajına döner");
  await s3.calistir(() => { window.VERI.BTCUSDT_1D = window.__asil1dKor; });
  await s3.kapat();

  // ─── 16d: canlı modda yan bölmeler ────────────────────────────────────────
  const SAHTE_CANLI = `(() => {
    const ZDS = { "15m": 900, "1h": 3600, "4h": 14400, "1D": 86400 };
    const k = window.canliTest = {
      cagri: [], akislar: [], ek: { BTCUSDT_4h: 12 }, hataZd: {}, gecikme: 5,
      sunucu(p, z) {
        const a = window.VERI[p + "_" + z], L = a[a.length - 1], s = ZDS[z], n = 3 + (k.ek[p + "_" + z] || 0);
        const mum = (j) => { const c = L[4] + j * 10; return [L[0] + j * s, c, c + 20, c - 20, c + 5, 100 + j]; };
        const kapali = [[L[0], L[1], L[2] + 7, L[3] - 7, L[4] + 3, L[5] + 11]];
        for (let j = 1; j <= n; j++) kapali.push(mum(j));
        return { kapali, acik: mum(n + 1) };
      },
      async eksikMumlar(p, z, sonZaman) {
        k.cagri.push({ p, z, sonZaman });
        await new Promise((c) => setTimeout(c, k.gecikme));
        if (k.hataZd[z]) throw Object.assign(new Error(k.hataZd[z]), { durum: 0, bekleSn: null });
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

  const s4 = await t.sayfa("about:blank", PENCERE);
  await s4.cdp("Page.addScriptToEvaluateOnNewDocument", { source: SAHTE_CANLI });
  await s4.git(s4.adres("replay.html"));
  await s4.calistir(() => { localStorage.clear(); canliTest.cagri.length = 0; canliTest.akislar.length = 0; });
  await s4.git(s4.adres("replay.html"));
  await hazirBekle(s4);
  await s4.bekleKosul(() => canliTest.akislar.length === 1 && !canli.dolduruluyor, { ad: "ana canlı akış" });

  // Üçlü düzene geç: bölme 0 = 1D (büyük), bölme 1 = 15m (küçük)
  await s4.ogeyeTikla("#yerlesim-dugme");
  await s4.bekleKosul(() => !!document.querySelector("#yerlesim-menu [data-yg-duzen]"), { ad: "yerleşim menüsü (s4)" });
  await s4.ogeyeTikla('#yerlesim-menu [data-yg-duzen="uclu"]');
  await bolmeVeriBekle(0, "BTCUSDT", "1D", s4);
  await s4.bekleKosul(() => ygDurum.bolmeler[1]?.canli?.hazir && !ygDurum.bolmeler[1].pencereBos, { ad: "15m canlı yan bölme hazır" });
  await s4.kare(3);

  // Büyük dilim (1D): ek ağ isteği yok, dosya sonrası kapanmış mumlar + oluşan mum ana diziden kurulur
  const buyuk = await s4.calistir(() => {
    const b0 = ygDurum.bolmeler[0];
    const dosya = window.VERI.BTCUSDT_1D;
    const veri = b0.mumSerisi.data();
    return {
      istek1D: canliTest.cagri.some((c) => c.z === "1D"),
      akis1D: canliTest.akislar.some((a) => a.z === "1D"),
      veriDegismedi: b0.dosyaYan === dosya && b0.yan !== dosya,
      dosyaSonT: dosya.at(-1)[0],
      bolmeSonT: veri.at(-1).time,
      yeniGunAdet: veri.filter((d) => d.time > dosya.at(-1)[0]).length,
      mesajGizli: b0.mesajEl.hidden,
    };
  });
  t.esit([buyuk.istek1D, buyuk.akis1D], [false, false], "canlıda büyük yan dilim (1D) için ağ isteği ve akış açılmaz");
  t.esit(buyuk.veriDegismedi, true, "window.VERI.BTCUSDT_1D değişmez, bölme kendi kopyasını kullanır");
  t.dogru(buyuk.yeniGunAdet >= 2 && buyuk.bolmeSonT > buyuk.dosyaSonT && buyuk.mesajGizli, `1D dosya sonrası kapanmış mumlar ve oluşan mum ana canlı diziden kurulur (${JSON.stringify(buyuk)})`);

  // Ana 4h akışından kapanmış + açık mum gelince 1D oluşan mumu güncellenir (elle kontrol, omYanGorunum'a yaslanmaz)
  await s4.calistir(() => {
    const a4 = canliTest.akislar[0], son = durum.mumlar.at(-1), yeni = [son[0] + 14400, son[4], son[4] + 55, son[4] - 5, son[4] + 44, 77];
    a4.g.mum([son[0], son[1], son[2] + 30, son[3], son[4] + 25, son[5] + 5], true);
    a4.g.mum(yeni, false);
  });
  await s4.kare(2);
  t.esit(
    await s4.calistir(() => {
      const b0 = ygDurum.bolmeler[0], saat = durum.mumlar[durum.i][0] + ZD["4h"];
      const gun = (Math.floor(saat / 86400) * 86400 === saat ? Math.floor(saat / 86400) - 1 : Math.floor(saat / 86400)) * 86400;
      const kapananSon = durum.mumlar[durum.i];
      const parcalar = durum.mumlar.slice(0, durum.i + 1).filter((m) => m[0] >= gun && m[0] + 14400 <= saat);
      const beklZaman = parcalar.length ? gun : b0.yan.at(-1)[0];
      const beklKapanis = parcalar.length ? parcalar.at(-1)[4] : b0.yan.at(-1)[4];
      const sonNokta = b0.mumSerisi.data().at(-1);
      return [sonNokta.time, sonNokta.close, beklZaman === gun && kapananSon[0] >= gun ? beklKapanis : sonNokta.close];
    }),
    await s4.calistir(() => {
      const b0 = ygDurum.bolmeler[0], saat = durum.mumlar[durum.i][0] + ZD["4h"];
      const gun = (Math.floor(saat / 86400) * 86400 === saat ? Math.floor(saat / 86400) - 1 : Math.floor(saat / 86400)) * 86400;
      const parcalar = durum.mumlar.slice(0, durum.i + 1).filter((m) => m[0] >= gun && m[0] + 14400 <= saat);
      const beklZaman = parcalar.length ? gun : b0.yan.at(-1)[0];
      const beklKapanis = parcalar.length ? parcalar.at(-1)[4] : b0.yan.at(-1)[4];
      return [beklZaman, beklKapanis, beklKapanis];
    }),
    "ana canlı akıştan yeni kapanmış mum gelince 1D bölmesi ek istek olmadan güncellenir",
  );

  // Küçük dilim (15m): kendi eksik mum isteği ve akışı var; gelen mumları alıyor
  const kucukOnce = await s4.calistir(() => {
    const b1 = ygDurum.bolmeler[1];
    const dosya = window.VERI.BTCUSDT_15m;
    return {
      istek15m: canliTest.cagri.filter((c) => c.z === "15m").length,
      akis15m: canliTest.akislar.find((a) => a.z === "15m")?.kapandi,
      veriDegismedi: b1.dosyaYan === dosya && b1.yan !== dosya,
      sonNokta: b1.mumSerisi.data().at(-1),
      sunucuAcik: canliTest.sunucu("BTCUSDT", "15m").acik,
      anaN: durum.mumlar.length,
    };
  });
  t.esit([kucukOnce.istek15m, kucukOnce.akis15m, kucukOnce.veriDegismedi], [1, false, true], "canlıda küçük yan dilim (15m) eksik mum çeker ve kendi akışını açar");
  t.esit([kucukOnce.sonNokta.time, kucukOnce.sonNokta.close], [kucukOnce.sunucuAcik[0], kucukOnce.sunucuAcik[4]], "15m bölmesi canlı son mumu gösterir");

  await s4.calistir(() => {
    const a15 = canliTest.akislar.find((a) => a.z === "15m" && !a.kapandi);
    const L = ygDurum.bolmeler[1].yan.at(-1);
    const kapanan = [L[0], L[1], L[2] + 30, L[3], L[4] + 22, L[5] + 5];
    const yeni = [L[0] + 900, kapanan[4], kapanan[4] + 15, kapanan[4] - 5, kapanan[4] + 12, 88];
    a15.g.mum(kapanan, true);
    a15.g.mum(yeni, false);
  });
  await s4.kare(2);
  const kucukSonra = await s4.calistir(() => ({
    son: ygDurum.bolmeler[1].mumSerisi.data().at(-1),
    anaN: durum.mumlar.length,
  }));
  t.esit([kucukSonra.son.time, kucukSonra.son.close, kucukSonra.anaN], [kucukOnce.sunucuAcik[0] + 900, kucukOnce.sunucuAcik[4] + 22 + 12, kucukOnce.anaN],
    "15m akışından gelen yeni mum bölmeyi günceller, ana diziyi değiştirmez");

  // Akış kapatma: zaman dilimi değişince, büyük dilime geçince ve Tek düzene dönünce
  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="1"] .yg-zd[data-yg-zd="1h"]');
  await s4.bekleKosul(() => canliTest.akislar.some((a) => a.z === "1h" && !a.kapandi), { ad: "1h yan akışı" });
  t.esit(
    await s4.calistir(() => [
      canliTest.akislar.find((a) => a.z === "15m").kapandi,
      canliTest.akislar.find((a) => a.z === "1h").kapandi,
    ]),
    [true, false],
    "bölmede zaman dilimi değişince eski 15m akışı kapanır, yeni 1h akışı açılır",
  );

  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="1"] .yg-zd[data-yg-zd="1D"]');
  await s4.kare(2);
  t.esit(await s4.calistir(() => canliTest.akislar.find((a) => a.z === "1h").kapandi), true, "büyük dilime geçince küçük dilim akışı kapanır");

  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="1"] .yg-zd[data-yg-zd="15m"]');
  await s4.bekleKosul(() => canliTest.akislar.filter((a) => a.z === "15m" && !a.kapandi).length === 1, { ad: "15m akışı yeniden açıldı" });
  await s4.ogeyeTikla("#yerlesim-dugme");
  await s4.bekleKosul(() => !!document.querySelector("#yerlesim-menu [data-yg-duzen]"), { ad: "menü tek için" });
  await s4.ogeyeTikla('#yerlesim-menu [data-yg-duzen="tek"]');
  await s4.kare(2);
  t.esit(
    await s4.calistir(() => [canliTest.akislar.filter((a) => a.z !== "4h").every((a) => a.kapandi), ygDurum.akislar.size]),
    [true, 0],
    "düzen Tek'e dönünce tüm yan akışlar kapanır",
  );

  // Replay açıkken istek ve akış yok
  await s4.ogeyeTikla("#yerlesim-dugme");
  await s4.bekleKosul(() => !!document.querySelector("#yerlesim-menu [data-yg-duzen]"), { ad: "menü ikili için" });
  await s4.ogeyeTikla('#yerlesim-menu [data-yg-duzen="ikili"]');
  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="0"] .yg-zd[data-yg-zd="15m"]');
  await s4.bekleKosul(() => ygDurum.akislar.size === 1, { ad: "ikili 15m akışı" });
  await s4.calistir(() => replayBaslat(durum.mumlar.length - 50));
  await s4.kare(2);
  const replayOnce = await s4.calistir(() => ({
    akislarKapali: canliTest.akislar.filter((a) => a.z !== "4h").every((a) => a.kapandi),
    ygAkis: ygDurum.akislar.size,
    cagriN: canliTest.cagri.length,
    akisN: canliTest.akislar.length,
  }));
  t.esit([replayOnce.akislarKapali, replayOnce.ygAkis], [true, 0], "replay başlayınca yan akışlar kapanır");
  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="0"] .yg-zd[data-yg-zd="1h"]');
  await bolmeVeriBekle(0, "BTCUSDT", "1h", s4);
  t.esit(
    await s4.calistir(() => [canliTest.cagri.length, canliTest.akislar.length]),
    [replayOnce.cagriN, replayOnce.akisN],
    "replay açıkken yan bölme ağ isteği ve akışı açmaz",
  );

  // En çok 3 akış sınırı ve ağ hatası yalıtımı
  await s4.ogeyeTikla("#replay-bitir");
  await s4.bekleKosul(() => !durum.replay, { ad: "replay bitti (s4)" });
  await s4.calistir(() => { canliTest.hataZd["15m"] = "Ağ hatası"; });
  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="0"] .yg-zd[data-yg-zd="15m"]');
  await s4.bekleKosul(() => document.querySelector('.yg-bolme[data-yg-indeks="0"] .yg-durum')?.textContent === "Canlı veri alınamadı", { ad: "ağ hatası mesajı" });
  const anaSonOnce = await s4.calistir(() => durum.mumlar.at(-1)[4]);
  await s4.calistir(() => {
    const a4 = canliTest.akislar[0], son = durum.mumlar.at(-1);
    a4.g.mum([son[0], son[1], son[2] + 5, son[3], son[4] + 11, son[5] + 1], false);
  });
  await s4.kare(2);
  t.esit(await s4.calistir(() => durum.mumlar.at(-1)[4]), anaSonOnce + 11, "yan bölmede ağ hatası varken ana grafik canlı akışla güncellenmeyi sürdürür");

  // İki bölme aynı küçük dilimi (15m) seçerse tek akış paylaşılır; biri bırakınca sürer, ikisi bırakınca kapanır
  await s4.calistir(() => { delete canliTest.hataZd["15m"]; });
  await s4.ogeyeTikla("#yerlesim-dugme");
  await s4.bekleKosul(() => !!document.querySelector("#yerlesim-menu [data-yg-duzen]"), { ad: "menü üçlü (paylaşım)" });
  await s4.ogeyeTikla('#yerlesim-menu [data-yg-duzen="uclu"]');
  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="0"] .yg-zd[data-yg-zd="15m"]');
  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="1"] .yg-zd[data-yg-zd="15m"]');
  await s4.bekleKosul(() => ygDurum.akislar.get("BTCUSDT_15m")?.bolmeler.size === 2 && ygDurum.akislar.get("BTCUSDT_15m")?.hazir, { ad: "iki bölme 15m paylaşımı" });
  const paylasimOnce = await s4.calistir(() => ({
    akisSayi: canliTest.akislar.filter((a) => a.z === "15m" && !a.kapandi).length,
    haritaBoy: ygDurum.akislar.size,
    bolmeSayi: ygDurum.akislar.get("BTCUSDT_15m").bolmeler.size,
    son: ygDurum.bolmeler[0].yan.at(-1),
  }));
  t.esit([paylasimOnce.akisSayi, paylasimOnce.haritaBoy, paylasimOnce.bolmeSayi], [1, 1, 2], "iki bölme aynı küçük dilimde tek akış paylaşır");

  await s4.calistir(() => {
    const a15 = canliTest.akislar.find((a) => a.z === "15m" && !a.kapandi);
    const L = ygDurum.bolmeler[0].yan.at(-1);
    a15.g.mum([L[0], L[1], L[2] + 5, L[3], L[4] + 33, L[5] + 2]);
  });
  await s4.kare(2);
  t.esit(
    await s4.calistir(() => ygDurum.bolmeler.map((b) => b.mumSerisi.data().at(-1).close)),
    [paylasimOnce.son[4] + 33, paylasimOnce.son[4] + 33],
    "paylaşılan akıştan gelen mum iki bölmeyi birden günceller",
  );

  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="0"] .yg-zd[data-yg-zd="1D"]');
  await s4.kare(2);
  t.esit(
    await s4.calistir(() => [
      canliTest.akislar.find((a) => a.z === "15m" && !a.kapandi)?.kapandi ?? null,
      ygDurum.akislar.get("BTCUSDT_15m")?.bolmeler.size ?? 0,
    ]),
    [false, 1],
    "bölme 0 bırakınca paylaşılan 15m akışı bölme 1 için açık kalır",
  );

  await s4.ogeyeTikla('.yg-bolme[data-yg-indeks="1"] .yg-zd[data-yg-zd="1D"]');
  await s4.kare(2);
  t.esit(
    await s4.calistir(() => [
      canliTest.akislar.filter((a) => a.z === "15m").every((a) => a.kapandi),
      ygDurum.akislar.size,
    ]),
    [true, 0],
    "son bölme de bırakınca paylaşılan 15m akışı kapanır",
  );

  // ygBuyukCanliTamamla: ana dizi yan mumun ortasından (04:00 UTC) başlıyorsa eksik ilk gün eklenmez, ilk tam günden başlar
  const kovaSonuc = await s4.calistir(() => {
    const G = 86400, gun0 = Date.UTC(2024, 0, 1) / 1000;
    const eskiAna = durum.mumlar, eskiI = durum.i;
    const sahteAna = [
      [gun0 + 14400, 100, 110, 90, 105, 10],
      [gun0 + 28800, 105, 115, 95, 110, 10],
      [gun0 + G, 200, 220, 190, 210, 20],
      [gun0 + G + 14400, 210, 230, 200, 220, 20],
      [gun0 + G + 28800, 220, 240, 210, 230, 20],
      [gun0 + G + 43200, 230, 250, 220, 240, 20],
      [gun0 + G + 57600, 240, 260, 230, 250, 20],
      [gun0 + G + 72000, 250, 270, 240, 260, 20],
      [gun0 + 2 * G, 260, 265, 255, 262, 5],
    ];
    const b0 = ygDurum.bolmeler[0], eskiDosya = b0.dosyaYan, eskiYan = b0.yan;
    durum.mumlar = sahteAna;
    durum.i = sahteAna.length - 1;
    b0.dosyaYan = [[gun0 - G, 90, 95, 85, 92, 50]];
    b0.yan = b0.dosyaYan;
    ygBuyukCanliTamamla(b0);
    const eklenenler = b0.yan.slice(1).map((m) => m[0]);
    durum.mumlar = eskiAna;
    durum.i = eskiI;
    b0.dosyaYan = eskiDosya;
    b0.yan = eskiYan;
    return eklenenler;
  });
  t.esit(kovaSonuc, [Date.UTC(2024, 0, 2) / 1000], "ana dizi yan mumun ortasından başlıyorsa eksik ilk kova eklenmez, ilk tam kovadan başlar");

  t.esit(s4.hatalar, [], "canlı mod yan-grafik senaryolarında sayfada hata yok");
  await s4.kapat();
};
