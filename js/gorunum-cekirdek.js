"use strict";

// Görünüm ayarlarının modeli ve önizleme durumu. Ayar penceresi yüklenmeden de çalışır.
const gorunumCekirdek = (() => {
  const GA_TURLER = {
    mum: "Mum", bos: "İçi boş mum", bar: "Bar", cizgi: "Çizgi", alan: "Alan",
    taban: "Taban çizgisi", heikin: "Heikin Ashi", isaretli: "İşaretçili çizgi",
    basamak: "Basamaklı çizgi", sutun: "Sütun", yuksekDusuk: "Yüksek-düşük",
  };
  const GA_TIPLER = { duz: "Düz", kesik: "Kesik", nokta: "Noktalı", uzunKesik: "Uzun kesik" };
  const GA_SAAT = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const GA_RENK = /^#[0-9a-f]{6}$/i;
  const GA_SEANS_KIMLIKLERI = ["asya", "londra", "newYork"];
  const GA_TEMALAR = { sistem: "Sistem", light: "Açık", dark: "Koyu" };
  const GA_OLCEKLER = { normal: "Normal", log: "Logaritmik", yuzde: "Yüzde" };
  const GA_FILIGRAN = { kapali: "Kapalı", sembol: "Parite ve dilim", ozel: "Özel yazı" };
  const GA_ORTAK = {
    tur: GA_TURLER, govde: true, kenar: false, fitil: true, oncekiKapanis: false,
    hacim: true, hacimOpaklik: [0, 100], cizgiKalinlik: [1, 4],
    bilgiSembol: true, bilgiOHLC: true, bilgiDegisim: true, bilgiHacim: true,
    eksenBoyut: [10, 16], sonCizgi: true, sonEtiket: true, sonTip: GA_TIPLER,
    olcek: GA_OLCEKLER, ustBosluk: [0, 40], altBosluk: [0, 40], sagBosluk: [0, 100],
    gecis: false, dikeyOpaklik: [0, 100], yatayOpaklik: [0, 100],
    dikeyTip: GA_TIPLER, yatayTip: GA_TIPLER, artiBoyut: [1, 4], artiTip: GA_TIPLER, artiOpaklik: [0, 100],
    filigran: GA_FILIGRAN, filigranYazi: "metin", filigranOpaklik: [0, 100], filigranBoyut: [12, 96],
    yogunluk: { rahat: "Rahat", siki: "Sıkı" }, govdeOpaklik: [0, 100],
    arayuzBoyut: { kucuk: "Küçük", normal: "Normal", buyuk: "Büyük" },
    arayuzAile: { sistem: "Sistem", dar: "Dar", esAralikli: "Eş aralıklı" },
    imlec: { arti: "Artı", nokta: "Nokta", dikey: "Yalnız dikey", ok: "Ok" },
    seansBicim: { bant: "Arka plan bandı", serit: "Üstte ince şerit" },
  };
  const GA_RENKLER = [
    "zemin", "zeminAlt", "yukari", "asagi", "kenarY", "kenarA", "fitilY", "fitilA",
    "cizgiRenk", "eksenRenk", "dikeyRenk", "yatayRenk", "artiRenk", "filigranRenk", "vurgu", "panel",
  ];
  const GA_VARSAYILAN = {
    tur: "mum", govde: true, kenar: false, fitil: true, oncekiKapanis: false, hacim: true, hacimOpaklik: 35,
    cizgiKalinlik: 2, bilgiSembol: true, bilgiOHLC: true, bilgiDegisim: true, bilgiHacim: true,
    eksenBoyut: 11, sonCizgi: true, sonEtiket: true, sonTip: "kesik",
    olcek: "normal", ustBosluk: 8, altBosluk: 20, sagBosluk: 15,
    gecis: false, dikey: true, yatay: true, dikeyOpaklik: 100, yatayOpaklik: 100,
    dikeyTip: "duz", yatayTip: "duz", artiBoyut: 1, artiTip: "uzunKesik", artiOpaklik: 60,
    filigran: "kapali", filigranYazi: "", filigranOpaklik: 12, filigranBoyut: 48, yogunluk: "rahat",
    govdeOpaklik: 100, arayuzBoyut: "normal", arayuzAile: "sistem", imlec: "arti", seansBicim: "bant",
  };

  function gaSeansDogrula(kayit) {
    const seanslar = {};
    for (const ad of GA_SEANS_KIMLIKLERI) {
      const s = kayit?.[ad];
      if (!s || typeof s !== "object") continue;
      const deger = {};
      if (typeof s.acik === "boolean") deger.acik = s.acik;
      if (typeof s.renk === "string" && GA_RENK.test(s.renk)) deger.renk = s.renk.toLowerCase();
      if (Number.isInteger(s.opaklik) && s.opaklik >= 0 && s.opaklik <= 100) deger.opaklik = s.opaklik;
      for (const alan of ["bas", "bit"]) {
        if (typeof s[alan] === "string" && GA_SAAT.test(s[alan])) deger[alan] = s[alan];
      }
      if (Object.keys(deger).length) seanslar[ad] = deger;
    }
    return seanslar;
  }

  function gaDogrula(kayit) {
    const g = { ortak: {}, dark: {}, light: {} };
    if (typeof kayit?.tema === "string" && Object.hasOwn(GA_TEMALAR, kayit.tema)) g.tema = kayit.tema;
    for (const [ad, kural] of Object.entries(GA_ORTAK)) {
      const v = kayit?.ortak?.[ad];
      if (typeof kural === "boolean" && typeof v === "boolean") g.ortak[ad] = v;
      else if (Array.isArray(kural) && Number.isInteger(v) && v >= kural[0] && v <= kural[1]) g.ortak[ad] = v;
      else if (kural === "metin" && typeof v === "string") g.ortak[ad] = v.slice(0, 80);
      else if (typeof kural === "object" && !Array.isArray(kural) && typeof v === "string" && Object.hasOwn(kural, v)) g.ortak[ad] = v;
    }
    for (const tema of ["dark", "light"]) {
      for (const ad of ["dikey", "yatay"]) {
        if (typeof kayit?.[tema]?.[ad] === "boolean") g[tema][ad] = kayit[tema][ad];
      }
      for (const ad of GA_RENKLER) {
        const v = kayit?.[tema]?.[ad];
        if (typeof v === "string" && GA_RENK.test(v)) g[tema][ad] = v.toLowerCase();
      }
    }
    const seanslar = gaSeansDogrula(kayit?.ortak?.seanslar);
    if (Object.keys(seanslar).length) g.ortak.seanslar = seanslar;
    return g;
  }

  // Şablon içe aktarımı tüm belgeyi doğrular. Depo okurken ise geçerli alanları koruruz.
  function gaSablonCoz(metin) {
    try {
      if (typeof metin !== "string" || metin.length > 12000) return null;
      const belge = JSON.parse(metin);
      if (belge?.v !== 1 || !belge.gorunum || Object.keys(belge).length !== 2) return null;
      const duz = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
      const temiz = gaDogrula(belge.gorunum);
      const gecerli = (o, s) => duz(o) && Object.entries(o).every(([k, v]) => Object.hasOwn(s, k) &&
        (duz(v) ? gecerli(v, s[k]) : v === s[k] || (typeof v === "string" && GA_RENK.test(v) && v.toLowerCase() === s[k])));
      return ["ortak", "dark", "light"].every((k) => duz(belge.gorunum[k])) && gecerli(belge.gorunum, temiz) ? temiz : null;
    } catch {
      return null;
    }
  }

  function gaOzelTema(zemin, vurgu, yukari, asagi) {
    const yazi = gaKontrastliYazi(zemin, vurgu, 4.5);
    const izgara = gaKaristir(zemin, yazi, 0.14);
    return {
      tema: gaYaziRengi(zemin) === "#ffffff" ? "dark" : "light",
      renkler: { zemin, vurgu: yazi, yukari, asagi, panel: gaKaristir(zemin, yazi, 0.04),
        eksenRenk: yazi, artiRenk: yazi, dikeyRenk: izgara, yatayRenk: izgara },
    };
  }

  function gaHeikinAshi(m, acilis = (m[1] + m[4]) / 2) {
    return [m[0], acilis, Math.max(m[2], acilis), Math.min(m[3], acilis), (m[1] + m[2] + m[3] + m[4]) / 4, m[5]];
  }

  function gaKaristir(a, b, oran) {
    return "#" + [1, 3, 5].map((i) => {
      const bas = parseInt(a.slice(i, i + 2), 16), son = parseInt(b.slice(i, i + 2), 16);
      return Math.round(bas + (son - bas) * oran).toString(16).padStart(2, "0");
    }).join("");
  }

  function gaParlaklik(renk) {
    return [1, 3, 5].reduce((l, i, k) => {
      const x = parseInt(renk.slice(i, i + 2), 16) / 255;
      return l + [0.2126, 0.7152, 0.0722][k] * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    }, 0);
  }

  const gaYaziRengi = (renk) => gaParlaklik(renk) > 0.179 ? "#000000" : "#ffffff";
  function gaKontrastliYazi(zemin, yazi, hedef) {
    const z = gaParlaklik(zemin);
    for (let oran = 0; oran < 1; oran += 0.1) {
      const aday = gaKaristir(yazi, gaYaziRengi(zemin), oran);
      const y = gaParlaklik(aday);
      if ((Math.max(y, z) + 0.05) / (Math.min(y, z) + 0.05) >= hedef) return aday;
    }
    return gaYaziRengi(zemin);
  }

  function gaPanelRenkleri(panel) {
    const yazi = gaYaziRengi(panel);
    const ton = (oran) => {
      const renk = gaKaristir(panel, yazi, oran);
      return gaYaziRengi(renk) === yazi ? renk : gaKaristir(panel, yazi === "#ffffff" ? "#000000" : "#ffffff", oran);
    };
    const kutu = ton(0.06), hover = ton(0.10);
    const yaziParlakligi = gaParlaklik(yazi);
    const yaziZemini = [kutu, hover].reduce((yaklasan, zemin) => (
      Math.abs(gaParlaklik(zemin) - yaziParlakligi) < Math.abs(gaParlaklik(yaklasan) - yaziParlakligi) ? zemin : yaklasan
    ), panel);
    return {
      panel, kutu, hover, yazi, yazi2: gaKontrastliYazi(yaziZemini, gaKaristir(panel, yazi, 0.7), 4.5),
      ikon: yazi, cizgi: gaKaristir(panel, yazi, 0.24), ara: gaKaristir(panel, yazi, 0.16),
    };
  }

  const GRAFIK_RENK_ALANLARI = ["zemin", "izgara", "yukari", "asagi"];
  function eskiRenkleriOku(tema) {
    const o = ayar.grafikRenk?.[tema];
    if (!o || typeof o !== "object") return {};
    const s = {};
    for (const a of GRAFIK_RENK_ALANLARI) if (typeof o[a] === "string" && /^#[0-9a-f]{6}$/i.test(o[a])) s[a] = o[a];
    if (o.izgaraGizli === true) s.izgaraGizli = true;
    return s;
  }

  let onizleme = null;
  let gaKokRenkler = {};

  // Taslak onaylanana kadar kayıttan ayrı tutulur.
  function onizlemeYaz(taslak, eskiyiTemizle = false) {
    onizleme = taslak == null ? null : { deger: gaDogrula(taslak), eskiyiTemizle };
  }

  function etkinKayit() {
    return onizleme?.deger || gaDogrula(ayar.gorunum);
  }

  function eskiRenkler(tema) {
    return onizleme?.eskiyiTemizle ? {} : eskiRenkleriOku(tema);
  }

  function gaKokUygula(kayit, masaRenkBellek, zemineYazi) {
    const kok = document.documentElement;
    const tema = kayit.tema === "dark" || kayit.tema === "light" ? kayit.tema
      : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const degisen = kok.dataset.theme !== tema || masaRenkBellek.tema !== tema;
    if (kok.dataset.theme !== tema) kok.dataset.theme = tema;
    const renk = kayit[tema];
    const yeni = renk.panel ? gaPanelRenkleri(renk.panel) : {};
    if (renk.vurgu) {
      yeni.vurgu = renk.vurgu;
      yeni["vurgu-yazi"] = gaYaziRengi(renk.vurgu);
    }
    // Bilgi satırı grafiğin zeminini izler; temanın yazısı o zeminde okunmayacaksa (koyu temada açık zemin) izlemez.
    if (renk.zemin && (zemineYazi(renk.zemin) === "#ffffff") === (tema === "dark")) yeni["grafik-zemin"] = renk.zemin;
    for (const ad of Object.keys(gaKokRenkler)) {
      if (!Object.hasOwn(yeni, ad)) kok.style.removeProperty("--m-" + ad);
    }
    for (const [ad, v] of Object.entries(yeni)) {
      if (gaKokRenkler[ad] !== v) kok.style.setProperty("--m-" + ad, v);
    }
    if (degisen || JSON.stringify(gaKokRenkler) !== JSON.stringify(yeni)) {
      masaRenkBellek.d.clear();
      masaRenkBellek.tema = tema;
    }
    gaKokRenkler = yeni;
    kok.toggleAttribute("data-ga-koyu-isaret", yeni["vurgu-yazi"] === "#000000");
    kok.toggleAttribute("data-ga-siki", kayit.ortak.yogunluk === "siki");
    const boyut = kayit.ortak.arayuzBoyut || "normal";
    const aile = kayit.ortak.arayuzAile || "sistem";
    if (kok.dataset.gaBoyut !== boyut) kok.dataset.gaBoyut = boyut;
    if (kok.dataset.gaAile !== aile) kok.dataset.gaAile = aile;
  }

  return {
    turler: GA_TURLER, tipler: GA_TIPLER, temalar: GA_TEMALAR, olcekler: GA_OLCEKLER,
    filigran: GA_FILIGRAN, ortakAlanlar: GA_ORTAK, varsayilan: GA_VARSAYILAN,
    dogrula: gaDogrula, sablonCoz: gaSablonCoz, ozelTema: gaOzelTema,
    heikinAshi: gaHeikinAshi, karistir: gaKaristir, parlaklik: gaParlaklik,
    yaziRengi: gaYaziRengi, kontrastliYazi: gaKontrastliYazi, panelRenkleri: gaPanelRenkleri,
    etkinKayit, eskiRenkler, eskiRenkleriOku, onizlemeYaz, kokUygula: gaKokUygula,
  };
})();

modulHazir("gorunum-cekirdek");
