"use strict";

const GA_KARTLAR = [
  ["Varsayılan", "sistem"],
  ["Gece mavisi", "dark", "#101927", "#152133", "#65aaff", "#51c5ad", "#ff808f"],
  ["Grafit", "dark", "#1c1e22", "#25282d", "#a5b8e0", "#91b79d", "#ea9387"],
  ["Saf siyah", "dark", "#000000", "#101010", "#91b9ff", "#52ccb0", "#ff657a"],
  ["Kâğıt", "light", "#fbf7ec", "#f2ebda", "#79501e", "#277461", "#b34239"],
  ["Kutup sisi", "dark", "#242c39", "#2e3849", "#a1c7e4", "#9cccaf", "#eb9eaa"],
  ["Tek renk", "light", "#f5f5f5", "#ffffff", "#3e4145", "#777777", "#262626"],
  ["Yüksek karşıtlık", "dark", "#090a0e", "#171821", "#ffdf61", "#65ffce", "#ff7aa3"],
  ["Porselen", "light", "#f6f9fc", "#e9f0f8", "#275480", "#227362", "#ba4750"],
  ["Adaçayı", "light", "#f2f7f1", "#e4eee4", "#3b6248", "#287a58", "#a74450"],
  ["Lavanta sisi", "light", "#f8f5fc", "#eee7f7", "#634589", "#24766f", "#ab4568"],
  ["Kum taşı", "light", "#faf3ed", "#f2e5d9", "#824823", "#376a54", "#a54435"],
  ["Gelgit", "dark", "#102322", "#162e2d", "#76cdc2", "#76d6a8", "#f29c8a"],
  ["Mürdüm", "dark", "#231a29", "#302437", "#cbb0e8", "#a7ca86", "#f39cba"],
  ["Bakır cevheri", "dark", "#251d19", "#312620", "#e5b489", "#91c6bc", "#ee9275"],
  ["Gece fırtınası", "dark", "#161c29", "#202738", "#aabaf3", "#9fc7ff", "#f1aa62"],
];

const GA_PALETLER = [
  ["Klasik yeşil-kırmızı", "#089981", "#f23645"], ["Mavi-turuncu", "#2976de", "#dc7828"],
  ["Mavi-kırmızı", "#3575d3", "#d84b56"], ["Gri tonlu", "#939398", "#585860"],
  ["Mor-sarı", "#8d55c9", "#d29a22"], ["Renk körü dostu", "#009e73", "#cc79a7"],
];

const GA_TUR_GRUPLARI = [
  ["Mumlar", ["mum", "bos", "heikin", "bar", "yuksekDusuk"]],
  ["Çizgiler", ["cizgi", "isaretli", "basamak"]],
  ["Alanlar", ["alan", "taban", "sutun"]],
];
const GA_TUR_SIMGE = {
  mum: '<path d="M6 2v3m0 8v4m8-15v6m0 7v3"/><path d="M4 5h4v8H4zM12 8h4v7h-4z" fill="currentColor"/>',
  bos: '<path d="M6 2v3m0 8v4m8-15v6m0 7v3M4 5h4v8H4zM12 8h4v7h-4z"/>',
  heikin: '<path d="M5 7v10m5-14v14m5-16v12"/><path d="M3 10h4v4H3zM8 7h4v5H8zM13 4h4v5h-4z" fill="currentColor"/>',
  bar: '<path d="M6 4v12m-3-7h3m0 3h3m5-10v12m-3-5h3m0-3h3"/>',
  yuksekDusuk: '<path d="M5 6v11m5-13v10m5-12v9M3 6h4m1-2h4m1-2h4M3 17h4m1-3h4m1-3h4"/>',
  cizgi: '<path d="m3 15 5-6 4 3 5-7"/>',
  isaretli: '<path d="m3 15 5-6 4 3 5-7"/><circle cx="8" cy="9" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  basamak: '<path d="M3 15h5V9h5V5h4"/>',
  alan: '<path d="m3 15 5-6 4 3 5-7v12H3z" fill="currentColor" fill-opacity=".25"/>',
  taban: '<path d="M2 10h16" stroke-dasharray="2 2"/><path d="m3 15 5-8 5 5 4-7"/>',
  sutun: '<path d="M4 16V9m6 7V5m6 11V7" stroke-width="3"/>',
};
const gaTurSimge = (tur) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GA_TUR_SIMGE[tur]}</svg>`;

let gaPencere = null;

function gaTurFavorileri() {
  const f = ayar.grafikTurFavori;
  return Array.isArray(f) ? [...new Set(f.filter((tur) => typeof tur === "string" && Object.hasOwn(GA_TUR_SIMGE, tur)))] : [];
}

function gaTurMenusunuAc(dugme) {
  if (acilirKutu.acikMi(dugme)) { acilirKutu.kapat(); return; }
  const liste = blOge("div", "ga-tur-liste");
  const turler = gorunumCekirdek.turler;
  const favoriler = gaTurFavorileri();
  let odak = null;
  for (const [ad, grup] of GA_TUR_GRUPLARI) {
    const bolum = blOge("section", "", { "aria-label": ad }, [blOge("h3", "", { yazi: ad })]);
    for (const tur of grup) {
      const etkin = grafikGorunum.tur === tur;
      const sec = blOge("button", "ga-tur-sec", { type: "button", "data-ga-tur": tur, "aria-pressed": String(etkin) }, [
        blOge("span", "ga-tur-ikon", { html: gaTurSimge(tur) }),
        blOge("span", "", { yazi: turler[tur] }),
      ]);
      if (etkin) odak = sec;
      dinle(sec, "click", () => {
        const kayit = gorunumCekirdek.dogrula(ayar.gorunum);
        kayit.ortak.tur = tur;
        ayar.gorunum = kayit;
        ayarKaydet();
        acilirKutu.kapat();
        temaUygula();
      }, "grafik-ayar");
      const favori = blOge("button", "ga-tur-yildiz", { type: "button", "aria-label": turler[tur] + " favorisi" });
      function guncelle(acik) {
        favori.textContent = acik ? "★" : "☆";
        favori.setAttribute("aria-pressed", String(acik));
      }
      guncelle(favoriler.includes(tur));
      dinle(favori, "click", () => {
        const onceki = gaTurFavorileri(), ekle = !onceki.includes(tur);
        ayar.grafikTurFavori = ekle ? [...onceki, tur] : onceki.filter((f) => f !== tur);
        ayarKaydet();
        guncelle(ekle);
      }, "grafik-ayar");
      bolum.append(blOge("div", "ga-tur-satir", null, [sec, favori]));
    }
    liste.append(bolum);
  }
  for (const secici of [".ga-tur-sec", ".ga-tur-yildiz"]) blOkGezinti(liste, secici);
  dinle(liste, "keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const satir = e.target.closest(".ga-tur-satir");
    if (!satir) return;
    e.preventDefault();
    satir.querySelector(e.key === "ArrowRight" ? ".ga-tur-yildiz" : ".ga-tur-sec").focus();
  }, "grafik-ayar");
  if (acilirKutu.ac(dugme, liste, {
    etiket: "Grafik türleri", sinif: "ga-tur-menu", odak,
    kapaninca: () => dugme.setAttribute("aria-expanded", "false"),
  })) dugme.setAttribute("aria-expanded", "true");
}

function gaSablonlar() {
  if (!Array.isArray(ayar.gorunumSablon)) return [];
  return ayar.gorunumSablon.filter((s) => typeof s?.ad === "string" && s.ad.trim() && s.ad.length <= 40 &&
    s.deger && typeof s.deger === "object" && !Array.isArray(s.deger));
}

function gaOnizle() {
  gorunumCekirdek.onizlemeYaz(gaPencere.taslak, gaPencere.eskiyiTemizle);
  temaUygula();
}

function gaTaslakYaz(deger, eskiyiTemizle = true) {
  gaPencere.taslak = gorunumCekirdek.dogrula(deger);
  gaPencere.eskiyiTemizle = eskiyiTemizle;
  gaOnizle();
  gaBolumuKur();
}

function gaSablonDegeri() {
  const deger = gorunumCekirdek.dogrula(gaPencere.taslak);
  for (const tema of ["dark", "light"]) {
    const { izgara, izgaraGizli, ...eski } = gorunumCekirdek.eskiRenkler(tema);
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

function gaOzelTemaKontrolleri(p, r) {
  const kutu = blOge("div", "ga-ozel-tema");
  p.ozelRenkler ||= { zemin: r.zemin, vurgu: r.vurgu, yukari: r.yukari, asagi: r.asagi };
  for (const [ad, etiket] of [["zemin", "Zemin"], ["vurgu", "Yazı ve vurgu"], ["yukari", "Yükselen"], ["asagi", "Düşen"]]) {
    const renk = renkDugmesi({ renk: p.ozelRenkler[ad], baslik: "Kendi temam: " + etiket,
      degisince: (v) => { p.ozelRenkler[ad] = v; } });
    kutu.append(blOge("div", "", null, [renk, blOge("span", "", { yazi: etiket })]));
  }
  const uygula = yaziDugme({ yazi: "Temayı uygula", tikla: () => {
    const { zemin, vurgu, yukari, asagi } = p.ozelRenkler;
    const { tema, renkler } = gorunumCekirdek.ozelTema(zemin, vurgu, yukari, asagi);
    gaTaslakYaz({ ...p.taslak, ortak: { ...p.taslak.ortak, gecis: false }, tema,
      [tema]: { ...renkler, dikey: true, yatay: true } }, p.eskiyiTemizle);
    p.icerik.querySelector("[data-ga-ozel-uygula]").focus();
  } });
  uygula.dataset.gaOzelUygula = "";
  return blOge("div", "ga-atolye", null, [kutu, uygula]);
}

function gaSablonAktarim(p) {
  const girdi = blOge("textarea", "bl-girdi ga-sablon-metin", {
    rows: 3, maxlength: 12000, spellcheck: "false", "aria-label": "Tema şablonu JSON metni",
  });
  girdi.value = p.aktarim || "";
  dinle(girdi, "input", () => { girdi.removeAttribute("aria-invalid"); p.aktarim = girdi.value; }, "grafik-ayar");
  const durum = blOge("p", "ga-aktarim-durum", { role: "status" });
  const disa = yaziDugme({ yazi: "Dışa aktar", async tikla() {
    girdi.removeAttribute("aria-invalid");
    p.aktarim = girdi.value = JSON.stringify({ v: 1, gorunum: gaSablonDegeri() });
    try {
      await navigator.clipboard.writeText(girdi.value);
      if (!durum.isConnected) return;
      durum.textContent = "Şablon panoya kopyalandı.";
    } catch {
      if (!girdi.isConnected) return;
      girdi.select();
      durum.textContent = document.execCommand("copy") ? "Şablon panoya kopyalandı."
        : "Şablon seçildi. Kopyalamak için Ctrl+C tuşlarına basın.";
    }
  } });
  const ice = yaziDugme({ yazi: "İçe aktar", tikla() {
    const temiz = gorunumCekirdek.sablonCoz(girdi.value);
    if (!temiz) {
      girdi.setAttribute("aria-invalid", "true");
      durum.textContent = "Şablon geçersiz. Dışa aktarılan JSON metninin tamamını yapıştırın.";
      girdi.focus();
      return;
    }
    p.aktarim = girdi.value;
    gaTaslakYaz(temiz);
    p.icerik.querySelector(".ga-aktarim-durum").textContent = "Şablon önizlemeye uygulandı.";
    p.icerik.querySelector(".ga-sablon-metin").focus();
  } });
  return blOge("div", "ga-aktarim", null, [girdi, blOge("div", "ga-aksiyonlar", null, [disa, ice]), durum]);
}

const GA_BOLUMLER = ["Mumlar", "Bilgi satırı", "Ölçek ve çizgiler", "Tuval", "Arayüz", "Seanslar"];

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
    gaOnizle();
  }
  function sec(ad, yazi, liste, yenile = false) {
    const d = secimListesi({
      deger: o[ad], baslik: yazi,
      secenekler: Object.entries(liste).map(([deger, yazi]) => ({ deger, yazi })),
      degisince(v) {
        if (ad === "tema") { p.taslak.tema = v; gaOnizle(); }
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
    const [min, max] = gorunumCekirdek.ortakAlanlar[ad];
    const el = sayiKutusu({ deger: o[ad], min, max, genislik: 76, degisince: (v) => {
      if (Number.isInteger(v)) yaz(ad, v);
    } });
    el.girdi.setAttribute("aria-label", yazi + (birim ? " (" + birim + ")" : ""));
    el.dataset.ga = ad;
    satir(yazi + (birim ? " (" + birim + ")" : ""), el);
  }
  function yuzde(ad, yazi) {
    const [min, max] = gorunumCekirdek.ortakAlanlar[ad];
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
      sec("tur", "Grafik türü", gorunumCekirdek.turler, true);
      if (["cizgi", "isaretli", "basamak", "alan", "taban", "sutun", "yuksekDusuk"].includes(o.tur)) {
        satir("Seri rengi", renk("cizgiRenk", "Seri rengi", o.cizgiRenk));
        if (!["sutun", "yuksekDusuk"].includes(o.tur)) sayi("cizgiKalinlik", "Çizgi kalınlığı", "px");
      } else {
        baslik("Mum renkleri");
        const paletler = GA_PALETLER.map(([ad, y, a], i) => {
          const dugme = yaziDugme({ yazi: ad, sinif: "ga-palet", tikla() {
            Object.assign(p.taslak[etkinTema()], { yukari: y, asagi: a, kenarY: y, kenarA: a, fitilY: y, fitilA: a });
            gaOnizle();
            gaBolumuKur();
            p.icerik.querySelector('[data-ga-palet="' + i + '"]').focus();
          } });
          dugme.dataset.gaPalet = i;
          dugme.setAttribute("aria-pressed", String(r.yukari === y && r.asagi === a));
          dugme.style.setProperty("--ga-yukari", y);
          dugme.style.setProperty("--ga-asagi", a);
          return dugme;
        });
        satirlar.push(blOge("div", "ga-paletler", { role: "group", "aria-label": "Mum paletleri" }, paletler));
        for (const [ad, yazi, y, a] of [
          ["govde", "Gövde", "yukari", "asagi"], ["kenar", "Kenar", "kenarY", "kenarA"],
          ["fitil", "Fitil", "fitilY", "fitilA"],
        ]) {
          if (o.tur === "bar" && ad !== "govde") continue;
          satir(yazi, kontrol(ad, yazi + " göster"), renk(y, yazi + " yükselen", o[y] || r[y]), renk(a, yazi + " düşen", o[a] || r[a]));
        }
        yuzde("govdeOpaklik", "Gövde opaklığı");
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
        ? { normal: gorunumCekirdek.olcekler.normal, log: gorunumCekirdek.olcekler.log } : gorunumCekirdek.olcekler);
      satir("Eksen yazı rengi", renk("eksenRenk", "Eksen yazı rengi", o.eksenRenk));
      sayi("eksenBoyut", "Eksen yazı boyutu", "px");
      baslik("Son fiyat");
      acKapa("sonCizgi", "Fiyat çizgisi");
      acKapa("sonEtiket", "Fiyat etiketi");
      sec("sonTip", "Çizgi tipi", gorunumCekirdek.tipler);
      baslik("Grafik boşlukları");
      yuzde("ustBosluk", "Üst boşluk");
      yuzde("altBosluk", "Alt boşluk");
      sayi("sagBosluk", "Sağ boşluk", "mum");
      break;
    case 3: {
      satir("Geçişli zemin", kontrol("gecis", "Geçişli zemin"),
        renk("zemin", "Üst zemin rengi", r.zemin), renk("zeminAlt", "Alt zemin rengi", o.zeminAlt));
      for (const [ad, yazi] of [["dikey", "Dikey ızgara"], ["yatay", "Yatay ızgara"], ["arti", "İmleç"]]) {
        baslik(yazi);
        if (ad === "arti") sec("imlec", "İmleç biçimi", gorunumCekirdek.ortakAlanlar.imlec);
        satir("Çizgi rengi", ad === "arti" ? null : kontrol(ad, yazi + " göster"),
          renk(ad + "Renk", yazi + " rengi", o[ad + "Renk"]));
        yuzde(ad + "Opaklik", yazi + " opaklığı");
        sec(ad + "Tip", yazi + " çizgi tipi", gorunumCekirdek.tipler);
        if (ad === "arti") sayi("artiBoyut", "Çizgi kalınlığı", "px");
      }
      baslik("Filigran");
      sec("filigran", "Filigran içeriği", gorunumCekirdek.filigran, true);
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
      sec("tema", "Tema", gorunumCekirdek.temalar, true);
      satir("Vurgu rengi", renk("vurgu", "Vurgu rengi", r.vurgu));
      satir("Panel zemini", renk("panel", "Panel zemini", r.panel));
      sec("yogunluk", "Yoğunluk", gorunumCekirdek.ortakAlanlar.yogunluk);
      sec("arayuzBoyut", "Arayüz yazı boyutu", gorunumCekirdek.ortakAlanlar.arayuzBoyut);
      sec("arayuzAile", "Arayüz yazı tipi", gorunumCekirdek.ortakAlanlar.arayuzAile);
      baslik("Hazır temalar");
      satirlar.push(blOge("div", "ga-aksiyonlar", { role: "group", "aria-label": "Tema filtresi" },
        [["tum", "Tümü"], ["light", "Açık"], ["dark", "Koyu"]].map(([ad, yazi]) => {
          const b = yaziDugme({ yazi, tikla() {
            p.temaFiltre = ad;
            gaBolumuKur();
            p.icerik.querySelector('[data-ga-filtre="' + ad + '"]').focus();
          } });
          b.dataset.gaFiltre = ad;
          b.setAttribute("aria-pressed", String((p.temaFiltre || "tum") === ad));
          return b;
        })));
      satirlar.push(blOge("div", "ga-kartlar", null, GA_KARTLAR.flatMap(([ad, tema, zemin, panel, vurgu, yukari, asagi], i) => {
        if (p.temaFiltre && p.temaFiltre !== "tum" && p.temaFiltre !== tema) return [];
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
              dikey: true, yatay: true, dikeyRenk: gorunumCekirdek.karistir(zemin, gorunumCekirdek.yaziRengi(zemin), 0.09),
              yatayRenk: gorunumCekirdek.karistir(zemin, gorunumCekirdek.yaziRengi(zemin), 0.09) },
          } : {}, i ? p.eskiyiTemizle : true);
          p.icerik.querySelector('[data-ga-kart="' + i + '"]').focus();
        }, "grafik-ayar");
        return b;
      })));
      baslik("Kendi temam");
      satirlar.push(gaOzelTemaKontrolleri(p, r));
      baslik("Şablon aktarımı");
      satirlar.push(gaSablonAktarim(p));
      break;
    case 5:
      if (typeof seansZemin === "undefined") break;
      sec("seansBicim", "Seans görünümü", gorunumCekirdek.ortakAlanlar.seansBicim);
      satirlar.push(blOge("p", "ga-seans-not", {
        yazi: "Saatler standart UTC karşılığıyla kaydedilir. İstanbul karşılığı güncel yaz saatiyle gösterilir.",
      }));
      for (const [ad, seans] of Object.entries(seansZemin.ayarlar(o.seanslar))) {
        const yazSeans = (alan, deger) => {
          const kayit = p.taslak.ortak.seanslar ||= {};
          const kayitSeans = kayit[ad] ||= {};
          if (kayitSeans[alan] === deger) return;
          kayitSeans[alan] = deger;
          gaOnizle();
        };
        baslik(seans.ad);
        satir("Seansı göster",
          renkDugmesi({ renk: seans.renk, baslik: seans.ad + " rengi", degisince: (v) => yazSeans("renk", v) }),
          onayKutusu({ deger: seans.acik, baslik: seans.ad + " seansını göster", degisince: (v) => yazSeans("acik", v) }));
        const opaklik = blOge("output", "ga-yuzde", { yazi: "%" + seans.opaklik });
        satir("Opaklık", kaydirici({ deger: seans.opaklik, min: 0, max: 100, baslik: seans.ad + " opaklığı", degisince(v) {
          opaklik.textContent = "%" + v;
          yazSeans("opaklik", v);
        } }), opaklik);
        for (const [alan, etiket] of [["bas", "Başlangıç"], ["bit", "Bitiş"]]) {
          const saat = blOge("input", "bl-girdi ga-saat", { type: "time", required: true, "aria-label": seans.ad + " " + etiket.toLocaleLowerCase("tr") + " (UTC)" });
          saat.value = seans[alan];
          const ist = blOge("output", "ga-ist");
          const guncelle = () => { ist.textContent = seansZemin.istanbulSaati(ad, saat.value) + " TSİ"; };
          guncelle();
          dinle(saat, "change", () => {
            if (!saat.validity.valid) { saat.value = p.taslak.ortak.seanslar?.[ad]?.[alan] ?? seans[alan]; return; }
            yazSeans(alan, saat.value);
            guncelle();
          }, "grafik-ayar");
          satir(etiket + " (UTC)", saat, ist);
        }
      }
      break;
  }
  p.icerik.replaceChildren(blOge("h2", "", { yazi: GA_BOLUMLER[p.bolum] }), ...satirlar);
}

function gaKapat(kaydet) {
  const p = gaPencere;
  acilirKutu.kapat({ odak: false });
  gaPencere = null;
  gorunumCekirdek.onizlemeYaz(null);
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
    taslak: gorunumCekirdek.dogrula(ayar.gorunum), sablonlar: gaSablonlar(), eskiyiTemizle: false };
  gorunumCekirdek.onizlemeYaz(gaPencere.taslak);
  document.body.append(perde);
  masa.inert = true;
  blSizmasin(perde);
  blOdakTuzagi(pencereEl);
  gaSuruklemeKur(pencereEl);
  gaBolumuKur();
  bolumler[0].focus();
}

function gaKur(ust) {
  const tur = blOge("button", "d", { type: "button", id: "grafik-tur-dugme", "aria-haspopup": "dialog", "aria-expanded": "false" });
  function turGuncelle() {
    const id = grafikGorunum.tur;
    if (tur.dataset.tur === id) return;
    tur.dataset.tur = id;
    const etiket = "Grafik türü: " + gorunumCekirdek.turler[id];
    tur.setAttribute("aria-label", etiket);
    tur.dataset.ipucu = etiket;
    tur.innerHTML = gaTurSimge(id);
  }
  ust.append(tur);
  turGuncelle();
  blDugmeTuslari(tur);
  dinle(tur, "click", () => gaTurMenusunuAc(tur), "grafik-ayar");
  olay.dinle("gorunumUygulandi", turGuncelle, "grafik-ayar");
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
