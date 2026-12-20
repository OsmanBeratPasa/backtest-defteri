"use strict";

// Tur 51: kısayol düzenleyici (js/kisayol.js). Yardım penceresinden açılır; araç ve işlev kısayolları
// değiştirilir, çakışmayı ve ayrılmış tarayıcı/sabit tuşları reddeder, tek tek ve toptan sıfırlanır.
const fs = require("node:fs");
const path = require("node:path");
const { DEPO, replayKonumu, ac, yenile, depoOku, hazirBekle } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const gorunurTik = async (secici) => {
    await s.calistir((q) => document.querySelector(q)?.scrollIntoView({ block: "nearest" }), secici);
    await s.kare(1);
    await s.ogeyeTikla(secici);
  };
  const yardimAc = async () => { await s.ogeyeTikla('[popovertarget="yardim"]'); await s.kare(2); };
  const ayarAc = async () => { await yardimAc(); await gorunurTik("#kisayol-ayar-ac"); await s.kare(2); };
  const durumMetni = () => s.calistir(() => document.querySelector(".kisayol-ayar-durum")?.textContent || "");

  // ─── Açılış ve sabit kısayollar ────────────────────────────────────────────
  await ayarAc();
  t.esit(await s.calistir(() => document.querySelector(".bl-pencere-ad")?.textContent), "Kısayol ayarları", "yardımdan kısayol ayarları penceresi açılır");
  const sabitler = await s.calistir(() => [...document.querySelectorAll(".kisayol-ayar-satir kbd")].map((k) => k.textContent));
  for (const tus of ["→", "←", "Boşluk", "R", "+ / −", "Esc"]) {
    t.dogru(sabitler.includes(tus), `sabit kısayol listede: ${tus}`);
  }

  // Panel en dar ve varsayılan genişlikteyken hiçbir kutu ya da düğme sağdan taşmaz.
  for (const g of [240, 280]) {
    await s.calistir((g) => document.documentElement.style.setProperty("--m-sag-g", g + "px"), g);
    await s.kare(3);
    t.esit(await s.calistir(() => {
      const sag = document.querySelector("#sag-panel").getBoundingClientRect().right + 1;
      return [...document.querySelectorAll(".kisayol-ayar-form *")].filter((e) => e.getBoundingClientRect().right > sag).length;
    }), 0, `${g} px panelde kısayol ayarları taşmaz`);
  }
  await s.calistir(() => document.documentElement.style.removeProperty("--m-sag-g"));

  // ─── Tarayıcı ve sabit kısayollar reddedilir ───────────────────────────────
  await gorunurTik('[data-kisayol-duzenle="arac-trend"]');
  for (const [tus, secenek] of [["r", { ctrl: true }], ["r", {}]]) {
    await s.tus(tus, secenek);
    t.dogru((await durumMetni()).includes("ayrılmış"), `${secenek.ctrl ? "Ctrl+" : ""}${tus.toUpperCase()} reddedilir`);
  }

  // Ctrl+T/W/N'yi tarayıcı kendine ayırır, sayfaya hiç gelmez; ret kuralı işlevden sınanır.
  for (const tus of ["t", "w", "n"]) {
    t.esit(await s.calistir((k) => kisayolAtanabilir(kisayolOlayTusu(new KeyboardEvent("keydown", { key: k, code: "Key" + k.toUpperCase(), ctrlKey: true })), "arac-trend"), tus), false, `Ctrl+${tus.toUpperCase()} reddedilir`);
  }

  // ─── Çakışma denetimi ──────────────────────────────────────────────────────
  await s.tus("y");
  t.dogru((await durumMetni()).includes("kullanılıyor"), "çakışan tuş (Y) uyarı verir ve reddedilir");
  t.esit(await s.calistir(() => document.querySelector('[data-kisayol-duzenle="arac-trend"]').value), "T", "reddedilen atama eski tuşu bozmaz");

  // ─── Araç ve işlev kısayolu değiştirme + kalıcılık ─────────────────────────
  await s.tus("q");
  t.esit(await s.calistir(() => document.querySelector('[data-kisayol-duzenle="arac-trend"]').value), "Q", "trend kısayolu Q olarak güncellenir");
  await gorunurTik('[data-kisayol-duzenle="gizle"]');
  await s.tus("g", { shift: true });
  await gorunurTik('[data-kisayol-duzenle="panel"]');
  await s.tus("b", { shift: true });
  await s.tus("Escape");
  await s.kare(2);

  t.esit((await depoOku(s, DEPO.ayar))?.kisayol, { "arac-trend": "Q", gizle: "Shift+G", panel: "Shift+B" },
    "özel kısayollar ayar.kisayol içine kaydedilir");
  await s.tus("t");
  t.esit(await s.calistir(() => cizim.arac), "imlec", "eski trend tuşu (T) artık çalışmaz");
  await s.tus("q");
  t.esit(await s.calistir(() => cizim.arac), "trend", "yeni trend tuşu (Q) çalışır");
  await s.tus("Escape");

  await s.tus("g", { shift: true });
  t.esit(await s.calistir(() => cizimlerGizli()), true, "yeni gizle kısayolu (Shift+G) çizimleri gizler");
  await s.tus("g", { shift: true });
  t.esit(await s.calistir(() => cizimlerGizli()), false, "Shift+G çizimleri yeniden gösterir");

  const panelOnce = await s.calistir(() => sagSutunAcik());
  await s.tus("b", { shift: true });
  t.esit(await s.calistir(() => sagSutunAcik()), !panelOnce, "yeni panel kısayolu (Shift+B) sağ paneli açar/kapatır");
  await s.tus("b", { shift: true });

  // Denetim bulguları: Shift+F sabit; özel tuş varken eski sabit tuşlar popover açıkken de ölüdür.
  t.esit(await s.calistir(() => [kisayolAtanabilir("Shift+F", "arac-trend"), kisayolAtanabilir("Shift+F", "panel"), KISAYOL_SABIT.some(([k]) => k === "Shift+F")]),
    [false, false, true], "Shift+F atanamaz ve sabit listede görünür");
  await s.calistir(() => {
    ayar.kisayol = { ...ayar.kisayol, geri: "Shift+Z" };
    kisayolOku();
    window.__geriSayi = 0;
    const eski = cizimGecmisi.uygula.bind(cizimGecmisi);
    cizimGecmisi.uygula = (ad) => { if (ad === "geri") window.__geriSayi++; return eski(ad); };
  });
  await yardimAc();
  t.esit(await s.calistir(() => !!document.querySelector("[popover]:popover-open")), true, "yardım popover'ı açık");
  const panelAcikMi = await s.calistir(() => sagSutunAcik());
  await s.tus("b", { ctrl: true });
  await s.tus("z", { ctrl: true });
  t.esit(await s.calistir(() => [sagSutunAcik(), window.__geriSayi]), [panelAcikMi, 0], "popover açıkken eski Ctrl+B ve Ctrl+Z özel tuş varken çalışmaz");
  await s.tus("Escape");
  await s.calistir(() => { delete ayar.kisayol.geri; kisayolOku(); });

  // Yenilemede korunma ve #sag-dugme ipucu
  await yenile(s);
  t.esit(await s.calistir(() => [document.querySelector("#sag-dugme").dataset.tus, ayar.kisayol]),
    ["Shift+B", { "arac-trend": "Q", gizle: "Shift+G", panel: "Shift+B" }], "yenilemede özel kısayollar korunur");
  await s.tus("q");
  t.esit(await s.calistir(() => cizim.arac), "trend", "yenilemeden sonra Q çalışır");
  await s.tus("Escape");

  // ─── Tek tek ve toptan sıfırlama ───────────────────────────────────────────
  await ayarAc();
  await gorunurTik('[data-kisayol-sifirla="arac-trend"]');
  t.esit(await s.calistir(() => [document.querySelector('[data-kisayol-duzenle="arac-trend"]').value, ayar.kisayol]),
    ["T", { gizle: "Shift+G", panel: "Shift+B" }], "tek tek sıfırlama yalnız seçili kısayolu döndürür");
  await gorunurTik("#kisayol-hepsini-sifirla");
  t.esit(await s.calistir(() => [ayar.kisayol ?? null, document.querySelector('[data-kisayol-duzenle="gizle"]').value, document.querySelector("#sag-dugme").dataset.tus]),
    [null, "Ctrl+Alt+H", "Ctrl+B"], "toptan sıfırlama ayar.kisayol'u temizler ve varsayılanları döndürür");
  await s.tus("Escape");
  // Özel kısayol yokken ok tuşu kısayol eşleme işi yapmaz (hızlı çıkış).
  await s.calistir(() => {
    window.__hesap = 0;
    const eski = kisayolOlayTusuHesapla;
    kisayolOlayTusuHesapla = (e) => { window.__hesap++; return eski(e); };
  });
  for (let k = 0; k < 3; k++) await s.tus("ArrowRight");
  t.dogru((await s.calistir(() => window.__hesap)) <= 3, "ok tuşu başına en çok bir kez tuş hesaplanır");
  t.esit(await s.calistir(() => window.__hesap), 0, "özel kısayol yokken ok tuşu hiç hesap yaptırmaz");
  t.esit(s.hatalar, [], "sayfada hata yok");
  await s.kapat();

  // ─── Dayanıklılık: kisayol.js yokken varsayılan tuşlar çalışır ─────────────
  const html = fs.readFileSync(path.join(t.kok, "replay.html"), "utf8")
    .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="../../">')
    .replace('<script src="js/kisayol.js" data-modul="kisayol"></script>', "");
  fs.writeFileSync(t.cikti("replay-kisayolsuz.html"), html);
  const s2 = await t.sayfa("test/cikti/replay-kisayolsuz.html");
  await s2.cdp("Page.bringToFront");
  await hazirBekle(s2);
  await s2.tus("t");
  t.esit(await s2.calistir(() => cizim.arac), "trend", "kisayol.js yokken T varsayılan olarak çalışır");
  await s2.tus("Escape");
  t.esit(s2.hatalar, [], "kisayol.js olmadan sayfada hata yok");
  await s2.kapat();
};
