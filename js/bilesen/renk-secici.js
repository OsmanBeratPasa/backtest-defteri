"use strict";

// Renk seçici: TradingView'deki gibi bir açılır kutu. Hazır palet, son kullanılanlar, özel renk (hex kutusu ve
// tarayıcının kendi renk seçicisi), isteğe bağlı opaklık kaydırıcısı. Her değişiklik anında geri bildirilir
// (kaydırıcı sürüklenirken de): çağıran çizimi hemen yeniden çizer, kullanıcı sonucu grafikte görür.
//
//   renkSecici.ac(capa, { renk: "#2962ff", saydamlik: 0.12, degisince(renk, saydamlik) {}, kapaninca() {} });
//   renkSecici.kapat();
//
// Renk hep "#rrggbb"; saydamlik ayrı sayıdır (0 görünmez … 1 dolu) ve verilmezse kaydırıcı çıkmaz.
// Arayüz: js/bilesen/OKU.md. Açılır kutu ve yardımcılar kontroller.js'te.

const BL_RENK_MODUL = "renk-secici";

// Palet TradingView'inkine yakın: üstte gri tonları, altında on renk sütunu. Her sütun: ana renk, sonra
// açıktan koyuya altı ton. Sütunlar: kırmızı, turuncu, sarı, yeşil, deniz yeşili, camgöbeği, mavi, mor,
// eflatun, pembe.
const BL_GRILER = ["#ffffff", "#d1d4dc", "#b2b5be", "#9598a1", "#787b86", "#5d606b", "#434651", "#2a2e39", "#131722", "#000000"];
const BL_RENK_SUTUNLARI = [
  ["#f23645", "#fccbcd", "#faa1a4", "#f77c80", "#f7525f", "#b22833", "#801922"],
  ["#ff9800", "#ffe0b2", "#ffcc80", "#ffb74d", "#ffa726", "#f57c00", "#e65100"],
  ["#ffeb3b", "#fff9c4", "#fff59d", "#fff176", "#ffee58", "#fbc02d", "#f57f17"],
  ["#4caf50", "#c8e6c9", "#a5d6a7", "#81c784", "#66bb6a", "#388e3c", "#1b5e20"],
  ["#089981", "#ace5dc", "#70ccbd", "#42bda8", "#22ab94", "#056656", "#00332a"],
  ["#00bcd4", "#b2ebf2", "#80deea", "#4dd0e1", "#26c6da", "#0097a7", "#006064"],
  ["#2962ff", "#bbd9fb", "#90bff9", "#5b9cf6", "#3179f5", "#1848cc", "#0c3299"],
  ["#673ab7", "#d1c4e9", "#b39ddb", "#9575cd", "#7e57c2", "#512da8", "#311b92"],
  ["#9c27b0", "#e1bee7", "#ce93d8", "#ba68c8", "#ab47bc", "#7b1fa2", "#4a148c"],
  ["#e91e63", "#f8bbd0", "#f48fb1", "#f06292", "#ec407a", "#c2185b", "#880e4f"],
];
const BL_SUTUN_SAYISI = BL_RENK_SUTUNLARI.length;
const BL_SON_RENK_SINIRI = 10;      // son kullanılanlar: bir satır
const BL_PALETIM_SINIRI = 12;       // kullanıcının kendi paleti (ayar.paletim)
const BL_DAMLA_IKON = '<path d="M13.6 3.5a2.1 2.1 0 013 3l-2.1 2.1 1 1-1.3 1.3-1-1-5.8 5.8-3.4.9.9-3.4 5.8-5.8-1-1L10 5.1l1 1z" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M6.4 13.6l2 2" stroke="currentColor" stroke-width="1.2"/>';

const blHexRgb = (hex) => {
  const n = parseInt((blHex(hex) || "#000000").slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const blRgbHex = (r, g, b) => "#" + [r, g, b].map((v) => blSinirla(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
const blRgbKanal = (s) => {
  const t = String(s ?? "").trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  const n = Number(t);
  return n >= 0 && n <= 255 ? n : null;
};

const blRenkKaresi = (r) => blOge("button", "bl-renk-kare",
  { type: "button", tabindex: "-1", "data-renk": r, "aria-label": r, "aria-pressed": "false", style: `background:${r}` });

const renkSecici = {
  _el: null,     // öğeler; ilk açılışta bir kez kurulur
  _d: null,      // açıkken: { renk, saydamlik (yoksa null), ilkRenk, degisince, kapaninca }

  get acik() { return !!renkSecici._d; },

  // Açtıysa true. Aynı çapada zaten açıksa kapatır ve false döner (düğmeye ikinci tık kapatır).
  ac(capa, secenek = {}) {
    if (acilirKutu.acikMi(capa) && !secenek.yeniden) { acilirKutu.kapat(); return false; }
    if (renkSecici._d) acilirKutu.kapat();     // başka düğmede açıktı: önce o biter (rengi son kullanılanlara girer)
    const el = renkSecici._el || renkSecici._kur();
    const d = renkSecici._d = {
      renk: blHex(secenek.renk) || "#000000",
      saydamlik: secenek.saydamlik == null ? null : blSinirla(Number(secenek.saydamlik) || 0, 0, 1),
      degisince: secenek.degisince, kapaninca: secenek.kapaninca,
    };
    d.ilkRenk = d.renk;
    renkSecici._sonYaz();
    renkSecici._paletimYaz();
    el.damla.classList.toggle("bl-gizli", typeof window.EyeDropper !== "function");
    el.saydamBolum.classList.toggle("bl-gizli", d.saydamlik == null);
    renkSecici._yaz();
    return acilirKutu.ac(capa, el.kok, {
      yeniden: true, sinif: "bl-acilir-renk", etiket: "Renk seçici", hiza: secenek.hiza, yon: secenek.yon,
      kapaninca: () => renkSecici._kapandi(d),
    });
  },

  kapat() { if (renkSecici._d) acilirKutu.kapat(); },

  // Son kullanılan renkler, en yenisi başta (ayar.sonRenkler). Depodaki bozuk kayıt ayıklanır.
  sonRenkler() {
    return (Array.isArray(ayar.sonRenkler) ? ayar.sonRenkler : []).map(blHex).filter(Boolean).slice(0, BL_SON_RENK_SINIRI);
  },

  // Kullanıcının kaydettiği özel palet (ayar.paletim, en çok 12 benzersiz renk).
  paletim() {
    const liste = Array.isArray(ayar.paletim) ? ayar.paletim : [];
    return [...new Set(liste.map(blHex).filter(Boolean))].slice(0, BL_PALETIM_SINIRI);
  },

  _paletimEkle() {
    const d = renkSecici._d;
    if (!d) return;
    const liste = renkSecici.paletim();
    if (liste.length >= BL_PALETIM_SINIRI || liste.includes(d.renk)) return;
    ayar.paletim = [...liste, d.renk];
    ayarKaydet();
    renkSecici._paletimYaz();
    renkSecici._yaz();
    acilirKutu.konumla();
  },

  _paletimSil(renk) {
    const liste = renkSecici.paletim().filter((r) => r !== renk);
    if (liste.length) ayar.paletim = liste; else delete ayar.paletim;
    ayarKaydet();
    renkSecici._paletimYaz();
    renkSecici._yaz();
    acilirKutu.konumla();
  },

  _kur() {
    const palet = blOge("div", "bl-renk-palet", { role: "group", "aria-label": "Palet" }, BL_GRILER.map(blRenkKaresi));
    for (let ton = 0; ton < BL_RENK_SUTUNLARI[0].length; ton++) {
      for (const sutun of BL_RENK_SUTUNLARI) palet.append(blRenkKaresi(sutun[ton]));
    }

    const sonSatir = blOge("div", "bl-renk-son-satir", { role: "group", "aria-label": "Son kullanılanlar" });
    const sonBolum = blOge("div", "bl-renk-son", null,
      [blOge("div", "bl-ayrac"), blOge("div", "bl-renk-etiket", { yazi: "Son kullanılanlar" }), sonSatir]);

    const paletimEkle = yaziDugme({ yazi: "Kaydet", baslik: "Geçerli rengi paletime kaydet", sinif: "bl-renk-paletim-ekle",
      tikla: () => renkSecici._paletimEkle() });
    const paletimSatir = blOge("div", "bl-renk-paletim-satir", { role: "group", "aria-label": "Paletim" });
    const paletimBolum = blOge("div", "bl-renk-paletim", null, [
      blOge("div", "bl-ayrac"),
      blOge("div", "bl-renk-paletim-bas", null, [blOge("div", "bl-renk-etiket", { yazi: "Paletim" }), paletimEkle]),
      paletimSatir,
    ]);

    // Özel renk: önizleme (opaklıkla birlikte, damalı zemin üstünde), hex kutusu, damlalık, tarayıcının renk seçicisi, RGB.
    const onizleme = blOge("span", "bl-renk-onizleme", { "aria-hidden": "true" });
    const hex = blOge("input", "bl-girdi bl-renk-hex",
      { type: "text", maxlength: "7", autocomplete: "off", spellcheck: "false", "aria-label": "Renk kodu (hex)" });
    const damla = ikonDugme({
      ikon: BL_DAMLA_IKON, baslik: "Ekrandan renk al", sinif: "bl-kenarli bl-renk-damla",
      async tikla() {
        if (typeof window.EyeDropper !== "function") return;
        try {
          const sonuc = await new window.EyeDropper().open();
          const h = blHex(sonuc?.sRGBHex);
          if (h && renkSecici._d) renkSecici._sec(h, "damla");
        } catch (err) {
          if (err?.name !== "AbortError") hataBildir(BL_RENK_MODUL, err);
        }
      },
    });
    const yerli = blOge("input", "bl-renk-yerli", { type: "color", tabindex: "-1", "aria-hidden": "true" });
    const arti = ikonDugme({
      ikon: BL_IKON.arti, baslik: "Özel renk seç", sinif: "bl-kenarli",
      tikla() {
        yerli.value = renkSecici._d ? renkSecici._d.renk : "#000000";
        try { yerli.showPicker(); } catch { yerli.click(); }      // showPicker eski tarayıcıda yok
      },
    });
    const ozel = blOge("div", "bl-renk-ozel", null, [onizleme, hex, damla, blOge("span", "bl-renk-arti", null, [yerli, arti])]);

    const rgbGirdiler = [["r", "R", "Kırmızı (R)"], ["g", "G", "Yeşil (G)"], ["b", "B", "Mavi (B)"]].map(([kod, kisa, ad]) => {
      const girdi = blOge("input", "bl-girdi bl-renk-rgb-girdi", {
        type: "text", inputmode: "numeric", maxlength: "3", autocomplete: "off", spellcheck: "false",
        "data-rgb": kod, "aria-label": ad,
      });
      return { kod, kisa, girdi };
    });
    const rgbSatir = blOge("div", "bl-renk-rgb", { role: "group", "aria-label": "RGB renk değerleri" },
      rgbGirdiler.map(({ kisa, girdi }) => blOge("label", "bl-renk-rgb-alan", null, [blOge("span", null, { yazi: kisa }), girdi])));

    const saydamKaydirici = blOge("input", "bl-renk-saydam-kaydirici", { type: "range", min: 0, max: 100, step: 1, "aria-label": "Opaklık" });
    const yuzde = sayiKutusu({ deger: 100, min: 0, max: 100, adim: 1, genislik: 54, baslik: "Opaklık (%)",
      degisince: (v) => renkSecici._saydam(v / 100, "yuzde") });
    const saydamBolum = blOge("div", "bl-renk-saydam", null, [
      blOge("div", "bl-ayrac"), blOge("div", "bl-renk-etiket", { yazi: "Opaklık" }),
      blOge("div", "bl-renk-saydam-satir", null, [saydamKaydirici, blOge("span", "bl-renk-yuzde", { yazi: "%", "aria-hidden": "true" }), yuzde]),
    ]);

    const kok = blOge("div", "bl-renk", null, [palet, sonBolum, paletimBolum, blOge("div", "bl-ayrac"), ozel, rgbSatir, saydamBolum]);

    const kareTik = (e) => {
      const silBtn = e.target.closest(".bl-renk-paletim-sil");
      if (silBtn) { renkSecici._paletimSil(silBtn.dataset.paletimSil); return; }
      const k = e.target.closest(".bl-renk-kare");
      if (k) renkSecici._sec(k.dataset.renk);
    };
    dinle(palet, "click", kareTik, BL_RENK_MODUL);
    dinle(sonSatir, "click", kareTik, BL_RENK_MODUL);
    dinle(paletimSatir, "click", kareTik, BL_RENK_MODUL);
    dinle(paletimSatir, "keydown", (e) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const k = e.target.closest(".bl-renk-kare");
      if (!k) return;
      e.preventDefault();
      renkSecici._paletimSil(k.dataset.renk);
    }, BL_RENK_MODUL);
    blOkGezinti(palet, ".bl-renk-kare", { sutun: BL_SUTUN_SAYISI, gezgin: true });
    blOkGezinti(sonSatir, ".bl-renk-kare", { yatay: true, gezgin: true });
    blOkGezinti(paletimSatir, ".bl-renk-kare", { yatay: true, gezgin: true });

    // Hex kutusu. Yazarken yalnızca altı hane tamamlanınca uygulanır: "296…" yazılırken üç haneli kısa yazım
    // sayılıp ara bir renk grafikte yanıp sönmesin. Kısa yazım (#abc) Enter'da ya da kutudan çıkınca kabul edilir.
    dinle(hex, "input", () => {
      const yazi = hex.value.trim().replace(/^#/, "");
      hex.classList.toggle("bl-hatali", !/^[0-9a-f]{0,6}$/i.test(yazi));
      if (yazi.length === 6 && blHex(yazi)) renkSecici._sec(blHex(yazi), "hex");
    }, BL_RENK_MODUL);
    const hexBitir = () => {
      const h = blHex(hex.value);
      if (h) renkSecici._sec(h); else renkSecici._yaz();      // geçersizse yazı son renge döner
    };
    dinle(hex, "change", hexBitir, BL_RENK_MODUL);
    // Kutuya fareyle ilk girişte bütün yazı seçilir: üstüne yazmak ya da yapıştırmak tek hareket olsun.
    let yeniOdak = false;
    dinle(hex, "focus", () => { yeniOdak = true; }, BL_RENK_MODUL);
    dinle(hex, "click", () => { if (yeniOdak) hex.select(); yeniOdak = false; }, BL_RENK_MODUL);
    dinle(hex, "keydown", (e) => {
      yeniOdak = false;
      if (e.key === "Enter") { hexBitir(); hex.select(); }
    }, BL_RENK_MODUL);

    const rgbOku = () => {
      let hepsiGecerli = true;
      const degerler = rgbGirdiler.map(({ girdi }) => {
        const v = blRgbKanal(girdi.value);
        girdi.classList.toggle("bl-hatali", v == null);
        if (v == null) hepsiGecerli = false;
        return v;
      });
      return hepsiGecerli ? degerler : null;
    };
    for (const { girdi } of rgbGirdiler) {
      dinle(girdi, "input", () => {
        const d = rgbOku();
        if (d) renkSecici._sec(blRgbHex(d[0], d[1], d[2]), "rgb");
      }, BL_RENK_MODUL);
      dinle(girdi, "change", () => { if (!rgbOku()) renkSecici._yaz(); }, BL_RENK_MODUL);
      dinle(girdi, "blur", () => { if (!rgbOku()) renkSecici._yaz(); }, BL_RENK_MODUL);
      dinle(girdi, "keydown", (e) => {
        if (e.key === "Enter") {
          const d = rgbOku();
          if (d) renkSecici._sec(blRgbHex(d[0], d[1], d[2]));
          else renkSecici._yaz();
          girdi.select();
        }
      }, BL_RENK_MODUL);
    }

    dinle(yerli, "input", () => renkSecici._sec(yerli.value, "yerli"), BL_RENK_MODUL);
    dinle(saydamKaydirici, "input", () => renkSecici._saydam(Number(saydamKaydirici.value) / 100, "kaydirici"), BL_RENK_MODUL);

    return (renkSecici._el = {
      kok, palet, sonBolum, sonSatir, paletimBolum, paletimEkle, paletimSatir,
      hex, damla, yerli, rgbGirdiler, saydamBolum, saydamKaydirici, yuzde,
    });
  },

  _sec(renk, kaynak) {
    const d = renkSecici._d;
    if (!d) return;
    const degisti = renk !== d.renk;
    d.renk = renk;
    renkSecici._yaz(kaynak);
    if (degisti) renkSecici._bildir();
  },

  _saydam(s, kaynak) {
    const d = renkSecici._d;
    if (!d || d.saydamlik == null) return;
    s = blSinirla(s, 0, 1);
    if (s === d.saydamlik) return;
    d.saydamlik = s;
    renkSecici._yaz(kaynak);
    renkSecici._bildir();
  },

  _bildir() {
    const d = renkSecici._d;
    if (d.degisince) guvenli(BL_RENK_MODUL, d.degisince)(d.renk, d.saydamlik ?? undefined);
  },

  // Durumu öğelere yazar. kaynak: değişikliği yapan kontrol; kullanıcının elindeki kutuya dokunulmaz
  // (yazarken hex kutusu, sürüklerken kaydırıcı yeniden yazılmaz).
  _yaz(kaynak) {
    const d = renkSecici._d, el = renkSecici._el;
    if (!d) return;
    for (const kume of [el.palet, el.sonSatir, el.paletimSatir]) {
      const kareler = [...kume.querySelectorAll(".bl-renk-kare")];
      const secili = kareler.find((k) => k.dataset.renk === d.renk);
      for (const k of kareler) {
        k.classList.toggle("bl-secili", k === secili);
        k.setAttribute("aria-pressed", String(k === secili));
        k.tabIndex = k === (secili || kareler[0]) ? 0 : -1;     // Tab kümeden tek öğede durur; içinde ok tuşları gezer
      }
    }
    const liste = renkSecici.paletim();
    const dolu = liste.length >= BL_PALETIM_SINIRI, varMi = liste.includes(d.renk);
    el.paletimEkle.disabled = dolu || varMi;
    const ekleBaslik = dolu ? "Paletim dolu (en çok 12 renk)" : varMi ? "Renk paletimde zaten var" : "Geçerli rengi paletime kaydet";
    el.paletimEkle.setAttribute("aria-label", ekleBaslik);
    blIpucu(el.paletimEkle, ekleBaslik);
    if (kaynak !== "hex") { el.hex.value = d.renk; el.hex.classList.remove("bl-hatali"); }
    if (kaynak !== "rgb") {
      const rgb = blHexRgb(d.renk);
      el.rgbGirdiler.forEach(({ girdi }, i) => { girdi.value = String(rgb[i]); girdi.classList.remove("bl-hatali"); });
    }
    el.yerli.value = d.renk;
    el.kok.style.setProperty("--bl-renk", d.renk);
    el.kok.style.setProperty("--bl-boya", blRgba(d.renk, d.saydamlik ?? 1));
    if (d.saydamlik != null) {
      const yuzde = Math.round(d.saydamlik * 100);
      if (kaynak !== "kaydirici") el.saydamKaydirici.value = yuzde;
      el.saydamKaydirici.setAttribute("aria-valuetext", "%" + yuzde);
      if (kaynak !== "yuzde") el.yuzde.degerYaz(yuzde);
    }
  },

  _sonYaz() {
    const el = renkSecici._el, liste = renkSecici.sonRenkler();
    el.sonSatir.replaceChildren(...liste.map(blRenkKaresi));
    el.sonBolum.classList.toggle("bl-gizli", !liste.length);
  },

  _paletimYaz() {
    const el = renkSecici._el, liste = renkSecici.paletim();
    el.paletimSatir.replaceChildren(...liste.map((r) => {
      const silBtn = blOge("button", "bl-renk-paletim-sil", {
        type: "button", tabindex: "-1", "data-paletim-sil": r, "aria-label": `${r} rengini paletten sil`, html: BL_IKON.kapat,
      });
      return blOge("span", "bl-renk-paletim-oge", null, [blRenkKaresi(r), silBtn]);
    }));
    el.paletimSatir.classList.toggle("bl-gizli", !liste.length);
  },

  // Kutu kapanınca: renk değiştiyse son hâli "son kullanılanlar"ın başına girer. Açıkken denenen ara renkler
  // girmez; satır gerçekten kullanılan renklerle dolar.
  _kapandi(d) {
    if (renkSecici._d === d) renkSecici._d = null;
    if (d.renk !== d.ilkRenk) {
      ayar.sonRenkler = [d.renk, ...renkSecici.sonRenkler().filter((r) => r !== d.renk)].slice(0, BL_SON_RENK_SINIRI);
      ayarKaydet();
    }
    if (d.kapaninca) guvenli(BL_RENK_MODUL, d.kapaninca)(d.renk, d.saydamlik ?? undefined);
  },
};

modulHazir("renk-secici");
