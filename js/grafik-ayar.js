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
];

let gaPencere = null;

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
      for (const [ad, yazi] of [["dikey", "Dikey ızgara"], ["yatay", "Yatay ızgara"], ["arti", "Artı imleci"]]) {
        baslik(yazi);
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
              dikey: true, yatay: true, dikeyRenk: gorunumCekirdek.karistir(zemin, gorunumCekirdek.yaziRengi(zemin), 0.09),
              yatayRenk: gorunumCekirdek.karistir(zemin, gorunumCekirdek.yaziRengi(zemin), 0.09) },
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
