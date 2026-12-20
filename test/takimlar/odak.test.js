"use strict";

const { DEPO, SAAT, ac, gorunur, nokta, replayKonumu , yenile } = require("./_yardimci");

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
  // Esc önce açık seçimi/aracı bırakır, odak kipinden sonraki basışta çıkılır.
  const bekleyen = await s.calistir(() => !!(cizim.yapim || cizim.secili || cizim.arac !== "imlec"));
  if (bekleyen) {
    await s.tus("Escape");
    t.esit(await s.calistir(() => [$("#masa").classList.contains("odak"), !!cizim.secili, cizim.arac]), [true, false, "imlec"], "odakta ilk Esc seçimi ve aracı bırakır, odak sürer");
  }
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

  // ─── Denetim bulguları: Esc sırası, yüzen ayar penceresi, Ctrl+B, şerit mesajı ───
  const odakta = () => s.calistir(() => $("#masa").classList.contains("odak"));
  await s.tus("F", { shift: true });
  t.esit(await odakta(), true, "denetim: odak açık");
  await s.tus("t");
  t.esit(await s.calistir(() => cizim.arac), "trend", "odakta T trend aracını seçer");
  await s.tus("Escape");
  t.esit([await odakta(), await s.calistir(() => cizim.arac)], [true, "imlec"], "odakta Esc önce aracı bırakır, odak sürer");
  await s.tus("r");
  t.esit(await s.calistir(() => durum.secim), true, "odakta R replay başlangıç seçimini açar");
  await s.tus("Escape");
  t.esit([await odakta(), await s.calistir(() => !!durum.secim)], [true, false], "odakta Esc önce başlangıç seçimini iptal eder");
  // Ctrl+B odakta görünmeyen sağ paneli sessizce değiştirmez.
  const sagDurum = () => s.calistir(() => [$("#masa").classList.contains("sag-kapali"), ayar.sagSutun]);
  const sagOnce = await sagDurum();
  await s.tus("b", { ctrl: true });
  t.esit(await sagDurum(), sagOnce, "odakta Ctrl+B panel durumunu değiştirmez");
  // Ayar penceresi odakta görünür (yüzen) açılır; Esc onu kapatır, odak kipi sürer.
  await s.calistir(() => {
    const el = document.createElement("div");
    el.textContent = "deneme";
    window.__pen = pencere.ac({ baslik: "Odak denemesi", icerik: el });
  });
  await s.kare(3);
  t.esit(await s.calistir(() => {
    const r = window.__pen.el.getBoundingClientRect();
    return [r.width > 50 && r.height > 50, !window.__pen.el.classList.contains("bl-yuvada")];
  }), [true, true], "odakta açılan pencere görünür ve yüzendir");
  await s.tus("Escape");
  t.esit([await odakta(), await s.calistir(() => !window.__pen.acik)], [true, true], "Esc pencereyi kapatır, odak kipi sürer");
  const iOnce = await s.calistir(() => durum.i);
  await s.tus("ArrowRight");
  t.esit(await s.calistir(() => durum.i), iOnce + 1, "pencere kapanınca kısayollar çalışır (kilit kalmadı)");
  // Şerit mesajı odakta kısa süre görünür, sonra kalkar.
  await s.calistir(() => seritMesaji("Odak mesajı", "warning", 1500));
  await s.calistir(() => new Promise((c) => setTimeout(c, 400)));
  t.esit(await s.calistir(() => {
    const e = $("#serit-mesaj"), r = e.getBoundingClientRect();
    return [!e.hidden, r.width > 20, getComputedStyle($("#serit")).opacity];
  }), [true, true, "1"], "odakta şerit mesajı görünür");
  await s.calistir(() => new Promise((c) => setTimeout(c, 1600)));
  t.esit(await s.calistir(() => [$("#serit-mesaj").hidden, getComputedStyle($("#serit")).opacity]), [true, "0"], "mesaj süresi dolunca odak şeridi yine gizlenir");
  await s.tus("F", { shift: true });
  t.esit(await odakta(), false, "denetim: odak kapandı");
  // Panele özel tuş atanmışsa odak kipinde o da paneli görünmeden değiştirmez; odak dışında çalışır.
  await s.calistir(() => { if ($("#masa").classList.contains("odak")) $("#odak-dugme").click(); ayar.kisayol = { ...(ayar.kisayol || {}), panel: "Shift+P" }; ayarKaydet(); });
  await yenile(s);
  const panelAcik = () => s.calistir(() => sagSutunAcik());
  const ilkPanel = await panelAcik();
  await s.tus("F", { shift: true });
  await s.tus("P", { shift: true });
  t.esit([await s.calistir(() => $("#masa").classList.contains("odak")), await panelAcik()], [true, ilkPanel], "odakta özel panel tuşu paneli değiştirmez");
  await s.tus("F", { shift: true });
  await s.tus("P", { shift: true });
  t.esit(await panelAcik(), !ilkPanel, "odak dışında özel panel tuşu çalışır");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
