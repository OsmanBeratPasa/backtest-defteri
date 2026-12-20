"use strict";

const GA_TURLER = {
  mum: "Mum", bos: "İçi boş mum", bar: "Bar", cizgi: "Çizgi", alan: "Alan",
  taban: "Taban çizgisi", heikin: "Heikin Ashi",
};
const GA_TIPLER = { duz: "Düz", kesik: "Kesik", nokta: "Noktalı" };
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
  yogunluk: { rahat: "Rahat", siki: "Sıkı" },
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
};

const GA_KARTLAR = [
  ["Varsayılan", "sistem"],
  ["Gece mavisi", "dark", "#101927", "#152133", "#65aaff", "#51c5ad", "#ff808f"],
  ["Grafit", "dark", "#1c1e22", "#25282d", "#a5b8e0", "#91b79d", "#ea9387"],
  ["Saf siyah", "dark", "#000000", "#101010", "#91b9ff", "#52ccb0", "#ff657a"],
  ["Kâğıt", "light", "#fbf7ec", "#f2ebda", "#79501e", "#277461", "#b34239"],
  ["Kutup sisi", "dark", "#242c39", "#2e3849", "#a1c7e4", "#9cccaf", "#eb9eaa"],
  ["Tek renk", "light", "#f5f5f5", "#ffffff", "#3e4145", "#777777", "#262626"],
  ["Yüksek karşıtlık", "dark", "#090a0e", "#171821", "#ffdf61", "#65ffce", "#ff7aa3"],
];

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
      if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) g[tema][ad] = v.toLowerCase();
    }
  }
  return g;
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

let gaPencere = null;
let gaKokRenkler = {};

function gaEtkinKayit() {
  return gaPencere?.taslak || gaDogrula(ayar.gorunum);
}

function gaKokUygula(kayit) {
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
}

function gaEskiRenkler(tema) {
  return gaPencere?.eskiyiTemizle ? {} : grafikRenkOzel(tema);
}

function gaSablonlar() {
  if (!Array.isArray(ayar.gorunumSablon)) return [];
  return ayar.gorunumSablon.filter((s) => typeof s?.ad === "string" && s.ad.trim() && s.ad.length <= 40 &&
    s.deger && typeof s.deger === "object" && !Array.isArray(s.deger));
}

function gaTaslakYaz(deger, eskiyiTemizle = true) {
  gaPencere.taslak = gaDogrula(deger);
  gaPencere.eskiyiTemizle = eskiyiTemizle;
  temaUygula();
  gaBolumuKur();
}

function gaSablonDegeri() {
  const deger = gaDogrula(gaPencere.taslak);
  for (const tema of ["dark", "light"]) {
    const { izgara, izgaraGizli, ...eski } = gaEskiRenkler(tema);
    deger[tema] = { ...eski, ...(izgara ? { dikeyRenk: izgara, yatayRenk: izgara } : {}), ...deger[tema] };
    if (izgaraGizli) {
      deger[tema].dikey ??= false;
      deger[tema].yatay ??= false;
    }
  }
  return deger;
}

function gaSablonAc(capa) {
  const p = gaPencere;
  sablonMenusu.ac(capa, {
    yon: "ust", sablonlar: () => p.sablonlar,
    uygula: (ad) => gaTaslakYaz(p.sablonlar.find((s) => s.ad === ad).deger),
    kaydet(ad) {
      p.sablonlar = [...p.sablonlar.filter((s) => s.ad !== ad), { ad, deger: gaSablonDegeri() }];
      p.sablonDegisti = true;
    },
    sil(ad) {
      p.sablonlar = p.sablonlar.filter((s) => s.ad !== ad);
      p.sablonDegisti = true;
    },
  });
}

const GA_BOLUMLER = ["Mumlar", "Bilgi satırı", "Ölçek ve çizgiler", "Tuval", "Arayüz"];

function gaBolumuKur() {
  const p = gaPencere, r = renkler(), o = grafikGorunum;
  const satirlar = [];
  const baslik = (yazi) => satirlar.push(blOge("h3", "ga-grup", { yazi }));
  const satir = (yazi, ...kontroller) => satirlar.push(blOge("div", "ga-satir", null, [
    blOge("span", "ga-etiket", { yazi }), ...kontroller,
  ]));
  function yaz(ad, v, temayaOzel = false) {
    const hedef = temayaOzel ? p.taslak[etkinTema()] : p.taslak.ortak;
    if (hedef[ad] === v) return;
    hedef[ad] = v;
    temaUygula();
  }
  function sec(ad, yazi, liste, yenile = false) {
    const d = secimListesi({
      deger: o[ad], baslik: yazi,
      secenekler: Object.entries(liste).map(([deger, yazi]) => ({ deger, yazi })),
      degisince(v) {
        if (ad === "tema") { p.taslak.tema = v; temaUygula(); }
        else yaz(ad, v);
        if (yenile) {
          gaBolumuKur();
          p.icerik.querySelector('[data-ga="' + ad + '"]').focus();
        }
      },
    });
    d.dataset.ga = ad;
    satir(yazi, d);
  }
  function kontrol(ad, yazi) {
    const el = onayKutusu({ deger: o[ad], baslik: yazi, degisince: (v) => yaz(ad, v, ad === "dikey" || ad === "yatay") });
    el.dataset.ga = ad;
    return el;
  }
  const acKapa = (ad, yazi) => satir(yazi, kontrol(ad, "Göster: " + yazi));
  function renk(ad, yazi, v) {
    const el = renkDugmesi({ renk: blHex(v) || "#808080", baslik: yazi, degisince: (v) => yaz(ad, v, true) });
    el.dataset.ga = ad;
    return el;
  }
  function sayi(ad, yazi, birim = "") {
    const [min, max] = GA_ORTAK[ad];
    const el = sayiKutusu({ deger: o[ad], min, max, genislik: 76, degisince: (v) => {
      if (Number.isInteger(v)) yaz(ad, v);
    } });
    el.girdi.setAttribute("aria-label", yazi + (birim ? " (" + birim + ")" : ""));
    el.dataset.ga = ad;
    satir(yazi + (birim ? " (" + birim + ")" : ""), el);
  }
  function yuzde(ad, yazi) {
    const [min, max] = GA_ORTAK[ad];
    const deger = blOge("span", "ga-yuzde", { "aria-hidden": "true", yazi: "%" + o[ad] });
    const el = kaydirici({ deger: o[ad], min, max, baslik: yazi, degisince(v) {
      deger.textContent = "%" + v;
      el.setAttribute("aria-valuetext", deger.textContent);
      yaz(ad, v);
    } });
    el.dataset.ga = ad;
    el.setAttribute("aria-valuetext", deger.textContent);
    satir(yazi, el, deger);
  }

  switch (p.bolum) {
    case 0:
      sec("tur", "Grafik türü", GA_TURLER, true);
      if (["cizgi", "alan", "taban"].includes(o.tur)) {
        satir("Çizgi rengi", renk("cizgiRenk", "Çizgi rengi", o.cizgiRenk));
        sayi("cizgiKalinlik", "Çizgi kalınlığı", "px");
      } else {
        baslik("Mum renkleri");
        for (const [ad, yazi, y, a] of [
          ["govde", "Gövde", "yukari", "asagi"], ["kenar", "Kenar", "kenarY", "kenarA"],
          ["fitil", "Fitil", "fitilY", "fitilA"],
        ]) {
          if (o.tur === "bar" && ad !== "govde") continue;
          satir(yazi, kontrol(ad, yazi + " göster"), renk(y, yazi + " yükselen", o[y] || r[y]), renk(a, yazi + " düşen", o[a] || r[a]));
        }
        satir("Önceki kapanışa göre renklendir", kontrol("oncekiKapanis", "Önceki kapanışa göre renklendir"));
      }
      baslik("Hacim");
      acKapa("hacim", "Hacim çubukları");
      yuzde("hacimOpaklik", "Hacim opaklığı");
      break;
    case 1:
      acKapa("bilgiSembol", "Sembol ve zaman dilimi");
      acKapa("bilgiOHLC", "Açılış, yüksek, düşük ve kapanış");
      acKapa("bilgiDegisim", "Değişim");
      acKapa("bilgiHacim", "Hacim");
      break;
    case 2:
      sec("olcek", "Fiyat ölçeği", o.tur === "heikin"
        ? { normal: GA_OLCEKLER.normal, log: GA_OLCEKLER.log } : GA_OLCEKLER);
      satir("Eksen yazı rengi", renk("eksenRenk", "Eksen yazı rengi", o.eksenRenk));
      sayi("eksenBoyut", "Eksen yazı boyutu", "px");
      baslik("Son fiyat");
      acKapa("sonCizgi", "Fiyat çizgisi");
      acKapa("sonEtiket", "Fiyat etiketi");
      sec("sonTip", "Çizgi tipi", GA_TIPLER);
      baslik("Grafik boşlukları");
      yuzde("ustBosluk", "Üst boşluk");
      yuzde("altBosluk", "Alt boşluk");
      sayi("sagBosluk", "Sağ boşluk", "mum");
      break;
    case 3: {
      satir("Geçişli zemin", kontrol("gecis", "Geçişli zemin"),
        renk("zemin", "Üst zemin rengi", r.zemin), renk("zeminAlt", "Alt zemin rengi", o.zeminAlt));
      for (const [ad, yazi] of [["dikey", "Dikey ızgara"], ["yatay", "Yatay ızgara"], ["arti", "Artı imleci"]]) {
        baslik(yazi);
        satir("Çizgi rengi", ad === "arti" ? null : kontrol(ad, yazi + " göster"),
          renk(ad + "Renk", yazi + " rengi", o[ad + "Renk"]));
        yuzde(ad + "Opaklik", yazi + " opaklığı");
        sec(ad + "Tip", yazi + " çizgi tipi", GA_TIPLER);
        if (ad === "arti") sayi("artiBoyut", "Çizgi kalınlığı", "px");
      }
      baslik("Filigran");
      sec("filigran", "Filigran içeriği", GA_FILIGRAN, true);
      if (o.filigran === "ozel") {
        const metin = blOge("input", "bl-girdi ga-metin", { type: "text", maxlength: 80, "aria-label": "Filigran yazısı" });
        metin.value = o.filigranYazi;
        dinle(metin, "input", () => yaz("filigranYazi", metin.value), "grafik-ayar");
        satir("Filigran yazısı", metin);
      }
      satir("Filigran rengi", renk("filigranRenk", "Filigran rengi", o.filigranRenk));
      yuzde("filigranOpaklik", "Filigran opaklığı");
      sayi("filigranBoyut", "Filigran boyutu", "px");
      break;
    }
    case 4:
      sec("tema", "Tema", GA_TEMALAR, true);
      satir("Vurgu rengi", renk("vurgu", "Vurgu rengi", r.vurgu));
      satir("Panel zemini", renk("panel", "Panel zemini", r.panel));
      sec("yogunluk", "Yoğunluk", GA_ORTAK.yogunluk);
      baslik("Hazır temalar");
      satirlar.push(blOge("div", "ga-kartlar", null, GA_KARTLAR.map(([ad, tema, zemin, panel, vurgu, yukari, asagi], i) => {
        const b = blOge("button", "ga-kart", { type: "button", "data-ga-kart": i });
        const onizleme = blOge("span", "ga-ornek", { "aria-hidden": "true" });
        onizleme.style.setProperty("--ga-ornek-zemin", zemin || masaRengi("zemin"));
        for (const [yukselis, boy, konum] of [[true, 9, 7], [false, 7, 9], [true, 13, 11], [true, 8, 18], [false, 11, 12]]) {
          const mum = blOge("i");
          mum.style.cssText = `--ga-mum:${yukselis ? yukari || masaRengi("mum-yukari") : asagi || masaRengi("mum-asagi")};height:${boy}px;bottom:${konum}px`;
          onizleme.append(mum);
        }
        b.append(onizleme, blOge("span", "", { yazi: ad }));
        dinle(b, "click", () => {
          gaTaslakYaz(i ? {
            ...p.taslak, tema, [tema]: { zemin, panel, vurgu, yukari, asagi,
              dikey: true, yatay: true, dikeyRenk: gaKaristir(zemin, gaYaziRengi(zemin), 0.09),
              yatayRenk: gaKaristir(zemin, gaYaziRengi(zemin), 0.09) },
          } : {}, i ? p.eskiyiTemizle : true);
          p.icerik.querySelector('[data-ga-kart="' + i + '"]').focus();
        }, "grafik-ayar");
        return b;
      })));
      break;
  }
  p.icerik.replaceChildren(blOge("h2", "", { yazi: GA_BOLUMLER[p.bolum] }), ...satirlar);
}

function gaKapat(kaydet) {
  const p = gaPencere;
  acilirKutu.kapat({ odak: false });
  gaPencere = null;
  if (kaydet) {
    ayar.gorunum = p.taslak;
    if (p.eskiyiTemizle) delete ayar.grafikRenk;
    if (p.sablonDegisti) ayar.gorunumSablon = p.sablonlar;
    ayarKaydet();
  }
  p.perde.remove();
  p.masa.inert = p.oncekiInert;
  p.disOdak.focus({ preventScroll: true });
  temaUygula();
  if (!kaydet && p.aralik) gorunumuKur(p.aralik.from, p.aralik.to);
}

function gaKonumla(el, sol, ust) {
  const { width, height } = el.getBoundingClientRect();
  const pay = 12;
  el.classList.add("ga-suruklendi");
  el.style.left = Math.max(pay, Math.min(sol, document.documentElement.clientWidth - width - pay)) + "px";
  el.style.top = Math.max(pay, Math.min(ust, document.documentElement.clientHeight - height - pay)) + "px";
}

function gaSuruklemeKur(el) {
  const baslik = el.querySelector(".ga-ust");
  let tutus = null;
  dinle(baslik, "pointerdown", (e) => {
    if (tutus || e.button !== 0 || e.target.closest("button")) return;
    const { left, top } = el.getBoundingClientRect();
    baslik.setPointerCapture(e.pointerId);
    tutus = { id: e.pointerId, x: e.clientX - left, y: e.clientY - top };
    baslik.classList.add("ga-tutulu");
  }, "grafik-ayar");
  dinle(baslik, "pointermove", (e) => {
    if (tutus?.id === e.pointerId) gaKonumla(el, e.clientX - tutus.x, e.clientY - tutus.y);
  }, "grafik-ayar");
  dinle(baslik, "lostpointercapture", (e) => {
    if (tutus?.id !== e.pointerId) return;
    tutus = null;
    baslik.classList.remove("ga-tutulu");
  }, "grafik-ayar");
}

function grafikAyarAc() {
  if (gaPencere) return;
  pencere.kapat();
  acilirKutu.kapat();
  const masa = $("#masa"), dugme = $("#gorunum-dugme");
  for (const menu of document.querySelectorAll("[popover]:popover-open")) menu.hidePopover();
  const disOdak = document.activeElement === document.body ? dugme : document.activeElement;
  const icerik = blOge("div", "ga-icerik", { id: "ga-icerik" });
  const nav = blOge("nav", "ga-bolumler", { "aria-label": "Ayar bölümleri" });
  const bolumler = GA_BOLUMLER.map((yazi, i) => {
    const d = yaziDugme({ yazi, tikla: () => {
      gaPencere.bolum = i;
      bolumler.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
      gaBolumuKur();
      icerik.scrollTop = 0;
    } });
    d.dataset.gaBolum = i;
    d.setAttribute("aria-pressed", String(i === 0));
    d.setAttribute("aria-controls", icerik.id);
    return d;
  });
  nav.append(...bolumler);
  blOkGezinti(nav, "[data-ga-bolum]");
  const sifirla = yaziDugme({ yazi: "Varsayılana dön", tikla: () => gaTaslakYaz({}) });
  sifirla.dataset.ga = "sifirla";
  const sablon = yaziDugme({ yazi: "Şablon", ok: true, tikla: () => gaSablonAc(sablon) });
  const iptal = yaziDugme({ yazi: "İptal", tikla: () => gaKapat(false) });
  const tamam = yaziDugme({ yazi: "Tamam", birincil: true, tikla: () => gaKapat(true) });
  const pencereEl = blOge("section", "ga-pencere", {
    role: "dialog", "aria-modal": "true", "aria-labelledby": "ga-baslik",
  }, [
    blOge("header", "ga-ust", null, [blOge("h2", "", { id: "ga-baslik", yazi: "Görünüm ayarları" }),
      ikonDugme({ ikon: BL_IKON.kapat, baslik: "İptal ve kapat", tikla: () => gaKapat(false) })]),
    blOge("div", "ga-govde", null, [nav, icerik]),
    blOge("footer", "ga-alt", null, [sablon, sifirla, iptal, tamam]),
  ]);
  const perde = blOge("div", "ga-perde", { "data-kisayol-kapali": true }, [pencereEl]);
  gaPencere = { perde, pencereEl, masa, disOdak, oncekiInert: masa.inert, icerik, bolum: 0, aralik: gorunenDizi(),
    taslak: gaDogrula(ayar.gorunum), sablonlar: gaSablonlar(), eskiyiTemizle: false };
  document.body.append(perde);
  masa.inert = true;
  blSizmasin(perde);
  blOdakTuzagi(pencereEl);
  gaSuruklemeKur(pencereEl);
  gaBolumuKur();
  bolumler[0].focus();
}

function gaKur(ust) {
  ust.insertAdjacentHTML("beforeend", `<button type="button" id="gorunum-dugme" class="d"
    aria-label="Görünüm ayarları" aria-haspopup="dialog" data-ipucu="Görünüm ayarları">
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true">
      <path d="m8.2 2.6-.6 2-1.2.7-2-.5-1.8 3.1 1.5 1.5v1.2l-1.5 1.5 1.8 3.1 2-.5 1.2.7.6 2h3.6l.6-2 1.2-.7 2 .5 1.8-3.1-1.5-1.5V9.4l1.5-1.5-1.8-3.1-2 .5-1.2-.7-.6-2z"/>
      <circle cx="10" cy="10" r="2.4"/>
    </svg></button>`);
  dinle("#gorunum-dugme", "click", grafikAyarAc, "grafik-ayar");
  dinle(window, "resize", () => {
    const el = gaPencere?.pencereEl;
    if (!el?.style.left) return;
    const { left, top } = el.getBoundingClientRect();
    gaKonumla(el, left, top);
    acilirKutu.konumla();
  }, "grafik-ayar");
  dinle(window, "keydown", (e) => {
    if (!gaPencere || e.key !== "Escape" || e.isComposing) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (acilirKutu.acik) acilirKutu.kapat();
    else gaKapat(false);
  }, "grafik-ayar", true);
  dinle(document, "focusin", (e) => {
    if (!gaPencere || gaPencere.perde.contains(e.target) || e.target.closest(".bl-acilir")) return;
    gaPencere.perde.querySelector("[aria-pressed=true]").focus();
  }, "grafik-ayar");
  olay.dinle("bosSagTik", grafikAyarAc, "grafik-ayar");
  olay.dinle("gorunumTema", () => {
    if (!gaPencere) return;
    const ad = document.activeElement?.dataset.ga;
    acilirKutu.kapat();
    gaBolumuKur();
    (ad && gaPencere.icerik.querySelector('[data-ga="' + ad + '"]') || gaPencere.perde.querySelector('[aria-pressed="true"]')).focus();
  }, "grafik-ayar");
}

const gaUst = document.querySelector("#ust-araclar");
if (gaUst) gaKur(gaUst);

modulHazir("grafik-ayar");
