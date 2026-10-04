"use strict";

// Hacim profili: görünen aralık göstergesi (menüden aç/kapa, ayarlar, değerler hacimProfili ile aynı, alt dilim
// verisi, replay'de sızıntı yok, kaydırırken hesap sayısı) ve sabit aralık çizim aracı.
const { DEPO, replayKonumu, ac, yenile, veriBekle, gorunur, metin, bildirimler } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });

  const menuAc = async () => {
    if (!(await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")))) await s.ogeyeTikla("#gostergeler");
  };
  const menuKapat = async () => {
    if (await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open"))) await s.tus("Escape");
    await s.calistir(() => document.activeElement.blur());
  };
  // Göstergenin sayfada tuttuğu son hesap (diziler düz diziye çevrilir).
  const durumu = () => s.calistir(() => {
    const g = hpGosterge, p = g.profil;
    return {
      bas: g.bas, bit: g.bit, t0: g.t0, t1: g.t1, zd: g.zd, bekliyor: g.bekliyor, hesap: g.hesapSayisi, i: durum.i,
      profil: p && { ...p, toplam: [...p.toplam], alis: [...p.alis], satis: [...p.satis] },
    };
  });
  // Bağımsız hesap: verilen dilimin mumlarından, açılışı ≥ t0 ve kapanışı ≤ t1 olanlar elle süzülür (sayfadaki
  // ikili aramadan ve replay kesmesinden bağımsız), sonra saf hacimProfili.
  const bagimsiz = (zd, t0, t1, secenek) => s.calistir((zd, t0, t1, secenek) => {
    const sure = ZD[zd], m = window.VERI[`${durum.parite}_${zd}`].filter((x) => x[0] >= t0 && x[0] + sure <= t1);
    const p = hacimProfili(m, 0, m.length - 1, secenek);
    return { ...p, toplam: [...p.toplam], alis: [...p.alis], satis: [...p.satis] };
  }, zd, t0, t1, secenek);
  const ALANLAR = ["mumSayisi", "alt", "ust", "adim", "satirSayisi", "hacim", "pocSatir", "poc", "vaAltSatir", "vaUstSatir", "vah", "val", "vaHacim", "toplam", "alis", "satis"];
  const sec = (p) => Object.fromEntries(ALANLAR.map((a) => [a, p?.[a]]));
  const ayni = async (ad, secenek = { satir: 24, degerAlani: 0.7 }) => {
    const d = await durumu();
    t.dogru(!!d.profil && d.profil.satirSayisi > 0, `${ad}: profil var`);
    t.esit(sec(d.profil), sec(await bagimsiz(d.zd, d.t0, d.t1, secenek)), `${ad}: değerler bağımsız hesapla (${d.zd} mumları) aynı`);
    return d;
  };
  const ekseniBekle = () => s.kare(3);

  // ─── Varsayılan: kapalı ────────────────────────────────────────────────────
  t.esit(await s.calistir(() => [gosterge.acik("hacim-profili"), hpGosterge.profil, hpGosterge.hesapSayisi, hpVeri.hesapSayisi, window.VERI.BTCUSDT_15m === undefined]),
    [false, null, 0, 0, true], "ilk açılışta kapalı: hesap yok, ince veri istenmedi");
  await menuAc();
  t.esit(await s.calistir(() => [document.querySelector("#hacim-profili-ac").checked, document.querySelector('[name="hp-satir"]:checked').value,
    document.querySelector("#hp-deger").value, document.querySelector("#hp-genislik").value, document.querySelector("#hp-ayrim").checked]),
    [false, "24", "70", "30", true], "menü: kapalı, 24 satır, %70, genişlik %30, ayrım açık");
  t.esit(await metin(s, "#hp-bilgi"), "Kapalı", "bilgi satırı: Kapalı");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#gosterge-menu [data-gosterge]")].map((e) => e.dataset.gosterge)), ["vwap", "rvwap", "hacim-profili"], "menüde üçüncü bölüm");

  // ─── Aç: önce grafiğin kendi mumlarıyla, 15m gelince yenilenir ─────────────
  await s.ogeyeTikla("#hacim-profili-ac");
  await s.bekleKosul(() => !!hpGosterge.profil && hpGosterge.zd === "15m" && !hpGosterge.bekliyor, { ad: "15m verisiyle profil" });
  let d = await ayni("açılınca");
  t.esit([d.zd, d.bit, d.t1], ["15m", d.i, await s.calistir(() => replaySaati())], "replay'de son görünen mum açılmış son mum, aralık replay saatinde biter");
  t.esit(await s.calistir(() => { const r = gorunenDizi(); return [Math.max(0, Math.ceil(r.from)), Math.min(durum.i, Math.floor(r.to))]; }), [d.bas, d.bit], "aralık = ekranda görünen açılmış mumlar");
  t.dogru(d.hesap >= 2, `veri gelince yeniden hesaplandı (${d.hesap} hesap)`);
  t.dogru(d.profil.val < d.profil.poc && d.profil.poc < d.profil.vah, "VAL < POC < VAH");
  t.esit(await metin(s, "#hp-bilgi"), `Görünen ${d.bit - d.bas + 1} mum · 15m mumlarından hesaplandı`, "bilgi satırı");
  await menuKapat();
  await ekseniBekle();
  await s.ekranGoruntusu(t.cikti("hacim-gosterge-acik.png"));

  t.esit(s.hatalar, [], "sayfada hata yok");
};
