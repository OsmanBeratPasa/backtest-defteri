"use strict";

// Tur 44: zaman aralığı düğmeleri (js/aralik.js).
// Yedi düğme, aynı dilimde görünüm (geçiş yok), dilim değiştiren düğme (replay saati korunur, gelecek görünmez),
// Tümü (verinin başından), vurgu ve grafikte kaydırınca vurgunun kalkması, replay kapalıyken verinin sonuna dayanma.
const { DEPO, replayKonumu, ac, veriBekle, depoOku, gorunur } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });

  const dugmeler = await s.calistir(() => [...document.querySelectorAll("#aralik button")].map((b) => b.textContent));
  t.esit(dugmeler, ["1G", "5G", "1A", "3A", "6A", "1Y", "Tümü"], "alt şeritte yedi aralık düğmesi");

  // Görünen aralık: kaç günlük ve sağ ucu nerede.
  const gorunum = () => s.calistir(() => {
    const r = gorunenDizi(), m = durum.mumlar, sure = ZD[durum.zd];
    const bas = Math.max(0, Math.ceil(r.from)), son = Math.min(durum.i, Math.floor(r.to));
    return {
      zd: durum.zd, replay: durum.replay, i: durum.i, saat: replaySaati(),
      gun: (m[son][0] + sure - m[bas][0]) / 86400, sag: r.to, bas,
      aktif: [...document.querySelectorAll("#aralik button.aktif")].map((b) => b.textContent),
    };
  });
  const bas = async (ad) => { await s.ogeyeTikla(`#aralik button[data-aralik="${ad}"]`); await s.kare(4); };
  const once = await gorunum();

  // 3A: 4h'te kalır, ~91 gün, sağ uç son açık mumun hemen sağında (gelecek yok).
  await bas("3A");
  let g = await gorunum();
  t.esit(g.zd, "4h", "3A: zaman dilimi 4h'te kalır");
  t.dogru(Math.abs(g.gun - 91) <= 2, `3A: ~91 gün görünür (${g.gun.toFixed(1)})`);
  t.dogru(g.sag >= g.i && g.sag <= g.i + 0.06 * (g.i - g.bas) + 1, "3A: sağ uç şimdi (replay), az boşlukla");
  t.esit([g.i, g.saat], [once.i, once.saat], "3A: replay konumu değişmez");
  t.esit(g.aktif, ["3A"], "3A: düğme vurgulu");

  // 1Y: 1D'ye geçer, replay saati korunur.
  await s.ogeyeTikla('#aralik button[data-aralik="1Y"]');
  await veriBekle(s, "BTCUSDT", "1D");
  await s.kare(4);
  g = await gorunum();
  t.esit([g.zd, g.replay], ["1D", true], "1Y: günlüğe geçer, replay sürer");
  t.dogru(Math.abs(g.saat - once.saat) < 86400, "1Y: replay saati korunur (bir gün içinde)");
  t.dogru(Math.abs(g.gun - 365) <= 2, `1Y: ~365 gün görünür (${g.gun.toFixed(1)})`);
  t.dogru(g.sag <= g.i + 0.06 * (g.i - g.bas) + 1, "1Y: gelecek görünmez");
  t.esit(g.aktif, ["1Y"], "1Y: düğme vurgulu");

  // 1G: 15m'e geçer, ~1 gün.
  await s.ogeyeTikla('#aralik button[data-aralik="1G"]');
  await veriBekle(s, "BTCUSDT", "15m");
  await s.kare(4);
  g = await gorunum();
  t.esit(g.zd, "15m", "1G: 15 dakikaya geçer");
  t.dogru(Math.abs(g.gun - 1) <= 0.05, `1G: ~1 gün görünür (${g.gun.toFixed(2)})`);
  t.dogru(Math.abs(g.saat - once.saat) < 86400, "1G: replay saati korunur");

  // Tümü: 1W, verinin başından.
  await s.ogeyeTikla('#aralik button[data-aralik="Tümü"]');
  await veriBekle(s, "BTCUSDT", "1W");
  await s.kare(4);
  g = await gorunum();
  t.esit([g.zd, g.bas <= 1], ["1W", true], `Tümü: haftalığa geçer, verinin ilk mumundan başlar (ilk görünen ${g.bas})`);

  // Grafikte sürükleyince vurgu kalkar.
  const k = await s.kutu("#grafik");
  await s.surukle(k.ox, k.oy, k.ox + 80, k.oy);
  await s.kare(2);
  t.esit((await gorunum()).aktif, [], "grafik kaydırılınca vurgu kalkar");

  // Replay kapalı: görünüm verinin sonuna dayanır.
  await s.ogeyeTikla("#replay-bitir");
  await s.kare(3);
  await bas("6A");
  await veriBekle(s, "BTCUSDT", "4h");
  await s.kare(4);
  g = await gorunum();
  t.esit([g.replay, g.zd], [false, "4h"], "6A replay kapalıyken: 4h");
  t.dogru(Math.abs(g.gun - 182) <= 2, `6A: ~182 gün (${g.gun.toFixed(1)})`);
  t.dogru(g.i === (await s.calistir(() => durum.mumlar.length - 1)) && g.sag >= g.i, "6A: verinin son mumuna dayanır");

  await s.calistir(() => {
    window.__eskiAralikVeriYukle = veriYukle;
    veriYukle = (parite, zd) => zd === "1D"
      ? new Promise((coz) => { window.aralikTestDevam = () => coz(window.__eskiAralikVeriYukle(parite, zd)); })
      : window.__eskiAralikVeriYukle(parite, zd);
  });
  await s.ogeyeTikla('#aralik [data-aralik="1Y"]');
  await s.ogeyeTikla('#aralik [data-aralik="3A"]');
  await s.calistir(() => window.aralikTestDevam());
  await s.bekleKosul(() => $('#aralik [data-aralik="3A"]').classList.contains("aktif"), { ad: "son aralık uygulandı" });
  await s.calistir(() => { veriYukle = window.__eskiAralikVeriYukle; delete window.__eskiAralikVeriYukle; });
  t.esit([(await gorunum()).zd, (await gorunum()).aktif], ["4h", ["3A"]], "yükleme sürerken son aralık seçimi geçerli");

  await s.boyut(960, 768);
  t.esit([await gorunur(s, "#aralik"), await gorunur(s, "#aralik-menu-dugme")], [false, true], "dar ekranda tek aralık düğmesi");
  await s.ogeyeTikla("#aralik-menu-dugme");
  await s.ogeyeTikla("#aralik-mevcut-zd");
  await s.ogeyeTikla('#aralik-menu [data-aralik="1G"]');
  t.esit([(await gorunum()).zd, (await gorunum()).aktif, (await depoOku(s, DEPO.ayar)).aralikMevcutZd],
    ["4h", ["1G"], true], "dar menüde aralık seçilir ve mum dilimi korunur");
  await s.yenile();
  await s.bekleKosul(() => !!durum.mumlar, { ad: "yenileme sonrası veri" });
  await s.kare(2);
  t.esit(await s.calistir(() => $("#aralik-mevcut-zd").checked), true, "aralikMevcutZd yenilemede korunur");
  await s.calistir(() => { localStorage.setItem("backtest-replay-ayar", JSON.stringify({ aralikMevcutZd: "evet" })); });
  await s.yenile();
  await s.bekleKosul(() => !!durum.mumlar, { ad: "bozuk tercih sonrası veri" });
  await s.kare(2);
  t.esit(await s.calistir(() => $("#aralik-mevcut-zd").checked), false, "bozuk aralikMevcutZd yok sayılır");
  // Mevcut dilim korunurken (Tümü) pencere yüz binlerce muma şişmez.
  t.esit(await s.calistir(() => ARALIK_EN_FAZLA_MUM <= 20000), true, "aralık görünümü mum sayısıyla sınırlı");
  await s.calistir(() => { ayar.aralikMevcutZd = true; });
  await s.calistir(() => aralikGoster("Tümü"));
  await s.kare(3);
  t.dogru(await s.calistir(() => { const r = gorunenDizi(); return r.to - r.from <= 20000 + 5; }), "mevcut dilimle Tümü en çok 20000 mum gösterir");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
