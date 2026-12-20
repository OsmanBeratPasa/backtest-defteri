"use strict";

const { DEPO, SAAT, ac, gorunur, nokta, replayKonumu } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, {
    [DEPO.konum]: replayKonumu(),
    [DEPO.ayar]: { sagSutun: true, yerlesim: { duzen: "ikili", zd: ["1D", "15m"] } },
  });
  const i = await s.calistir(() => durum.i);
  const stop = await s.calistir(() => {
    const m = durum.mumlar[durum.i];
    return m[4] * 0.96;
  });
  const g = await s.kutu("#grafik");
  const p = await nokta(s, i, stop);
  await s.tus("l");
  await s.tikla(g.ox, Math.min(g.y + g.h - 56, p.y));
  await s.ogeyeTikla("#odak-dugme");
  await s.kare(3);
  t.esit(await s.calistir(() => {
    const r = $("#grafik").getBoundingClientRect();
    return [r.x, r.y, r.width === innerWidth, r.height === innerHeight, !!document.fullscreenElement];
  }), [0, 0, true, true, false], "odakta grafik pencereyi kaplar");
  for (const sc of [".ust", "#araclar", "#satir", "#sag", "#yan-bolmeler"]) {
    t.esit(await gorunur(s, sc), false, sc + " odakta gizli");
  }
  await s.tus("ArrowRight");
  t.esit(await s.calistir(() => [durum.i, replaySaati()]), [i + 1, SAAT + 14400], "odakta ok ile mum ilerler");
  const fareAltta = async (fark) => {
    const [x, y] = await s.calistir(() => [innerWidth / 2, innerHeight]);
    await s.fare("mouseMoved", x, y - fark);
  };
  await fareAltta(2);
  t.esit(await s.calistir(() => $("#masa").classList.contains("odak-serit-acik")), true, "fare alta yaklaşınca denetim açılır");
  t.esit(await gorunur(s, "#ozet-cip"), true, "Emir sekmesi gizliyken özet odak şeridinde görünür");
  t.dogru((await s.kutu("#serit")).w > 150, "odak şeridi çökmeden görünür genişlikte");
  for (const sc of ["#geri", "#oynat", "#sonraki", "#hiz", "#ozet-cip"]) {
    t.esit(await gorunur(s, sc), true, sc + " odak şeridinde görünür");
  }
  await s.ogeyeTikla("#sonraki");
  t.esit(await s.calistir(() => durum.i), i + 2, "odak denetiminden mum ilerler");
  await s.tus("+");
  t.esit(await s.calistir(() => $("#hiz").value), "2", "odakta + hızı artırır");
  await s.tus("-");
  t.esit(await s.calistir(() => $("#hiz").value), "1", "odakta - hızı azaltır");
  await s.tus(" ");
  t.esit(await s.calistir(() => !!durum.zamanlayici), true, "odakta Boşluk oynatmayı başlatır");
  await s.tus(" ");
  t.esit(await s.calistir(() => !!durum.zamanlayici), false, "odakta Boşluk oynatmayı durdurur");
  await fareAltta(100);
  t.esit(await s.calistir(() => $("#masa").classList.contains("odak-serit-acik")), false, "fare uzaklaşınca denetim gizlenir");
  await s.tus("Escape");
  t.esit([await gorunur(s, "#sag"), await gorunur(s, "#yan-bolmeler")], [true, true], "Esc eski yerleşimi geri getirir");
  await s.tus("F", { shift: true });
  t.esit(await gorunur(s, ".ust"), false, "Shift+F odak kipini açar");
  // Odak kipinde stop/hedef değerlendirmesi ve kapanış deftere yazılır.
  const kapatma = await s.calistir(() => {
    const poz = cizimler().find((c) => c.tur === "long" && c.durum === "acik");
    if (!poz) return null;
    const sonraki = durum.mumlar[durum.i + 1];
    poz.n[2].p = Math.max(sonraki[2] + 100, poz.n[0].p + 100);
    poz.ilkStop = poz.n[2].p;
    cizimKaydet();
    return poz.id;
  });
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit(await s.calistir((id) => {
    const poz = cizimler().find((c) => c.id === id);
    const defter = JSON.parse(localStorage.getItem("backtest-defteri-v1") || "{}");
    return [poz?.durum, $("#ozet-cip").hidden, (defter.islemler || []).length >= 1];
  }, kapatma), ["kapali", true, true], "odakta stop/hedef kapanışı çalışır ve deftere yazılır");
  // Tam ekran seçeneği odak kipinden ayrıdır (yardımda ve odak şeridinde).
  await s.calistir(() => {
    window.__tamEkranCagri = 0;
    window.__eskiRequestFS = document.documentElement.requestFullscreen;
    document.documentElement.requestFullscreen = () => { window.__tamEkranCagri++; return Promise.resolve(); };
  });
  await fareAltta(2);
  await s.ogeyeTikla("#odak-ekran");
  t.esit(await s.calistir(() => window.__tamEkranCagri), 1, "odak şeridindeki tam ekran düğmesi requestFullscreen çağırır");
  await s.tus("F", { shift: true });
  t.esit(await gorunur(s, ".ust"), true, "Shift+F odak kipini kapatır");
  await s.ogeyeTikla(".yardim-dugme");
  await s.calistir((sc) => document.querySelector(sc)?.scrollIntoView({ block: "nearest" }), "#odak-tam-ekran"); // yardım uzunsa düğme aşağıda kalır
  await s.ogeyeTikla("#odak-tam-ekran");
  t.esit(await s.calistir(() => {
    const n = window.__tamEkranCagri;
    document.documentElement.requestFullscreen = window.__eskiRequestFS;
    return n;
  }), 2, "yardım menüsündeki tam ekran düğmesi ayrı seçenek olarak çalışır");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
