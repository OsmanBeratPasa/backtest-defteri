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
  await s.ogeyeTikla("#sonraki");
  t.esit(await s.calistir(() => durum.i), i + 2, "odak denetiminden mum ilerler");
  await fareAltta(100);
  t.esit(await s.calistir(() => $("#masa").classList.contains("odak-serit-acik")), false, "fare uzaklaşınca denetim gizlenir");
  await s.tus("Escape");
  t.esit([await gorunur(s, "#sag"), await gorunur(s, "#yan-bolmeler")], [true, true], "Esc eski yerleşimi geri getirir");
  await s.tus("F", { shift: true });
  t.esit(await gorunur(s, ".ust"), false, "Shift+F odak kipini açar");
  await s.tus("F", { shift: true });
  t.esit(await gorunur(s, ".ust"), true, "Shift+F odak kipini kapatır");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
