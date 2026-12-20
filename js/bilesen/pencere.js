"use strict";

// Pencere: modern, hafif ayar penceresi (TradingView'in ayar penceresi gibi). Başlık çubuğu (ad + kapat),
// isteğe bağlı sekmeler, kaydırılabilir gövde, alt çubuk (solda ve sağda düğme yerleri).
//
//   const p = pencere.ac({ baslik: "Fibonacci", genislik: 420,
//     sekmeler: [{ ad: "Seviyeler", icerik: el1 }, { ad: "Stil", icerik: el2 }],     // ya da icerik: el
//     altSol: el, altSag: el, kapaninca() {} });
//   p.kapat(); p.govde; p.sekmeSec("Stil");
//
// Başlığından sürüklenir, ekran dışına çıkmaz. Arkası yalnızca hafifçe kararır: grafik görünür kalır,
// kullanıcı ayarı değiştirirken sonucu grafikte görür. Esc ve dışarı tık kapatır. Aynı anda tek pencere.
//
// Yuvalı açılış (Masa, Tur 7): sayfada [data-pencere-yuva] öğesi varsa (replay: sağ sütundaki #sag-panel) pencere
// yüzmez, o yuvanın içinde panel olarak açılır: perde yok, sürüklenmez, grafiğin üstüne binmez. Genişliği yuvanınki
// (replay: sütun kapalıysa pencere süresince açılır). Esc, dışarı tık (tık yalnızca
// kapatır, altındaki öğeye geçmez), ✕ ve odak tuzağı aynıdır. Yuva yoksa (deneme sayfası) eskisi gibi yüzer.
// Arayüz: js/bilesen/OKU.md. Yardımcılar kontroller.js'te.

const BL_PENCERE_MODUL = "pencere";

const pencere = {
  _a: null,          // açık pencere: ac()'ın döndürdüğü nesne
  _konum: null,      // kullanıcı pencereyi sürüklediyse bıraktığı yer; sonraki pencere de orada açılır (sayfa yenilenene kadar)
  _sayac: 0,

  get acik() { return !!pencere._a; },
  kapat() { if (pencere._a) pencere._a.kapat(); },

  ac({ baslik = "", genislik = 420, sekmeler, icerik, sekme, altSol, altSag, kapaninca } = {}) {
    pencere.kapat();
    acilirKutu.kapat({ odak: false });      // sayfada açık kalmış bir açılır kutu pencerenin üstünde durmasın
    const oncekiOdak = document.activeElement;
    const kimlik = "bl-pencere-" + ++pencere._sayac;

    const ad = blOge("h2", "bl-pencere-ad", { id: kimlik + "-ad", yazi: baslik });
    const bas = blOge("div", "bl-pencere-baslik", null,
      [ad, ikonDugme({ ikon: BL_IKON.kapat, baslik: "Kapat", sinif: "bl-pencere-kapat", tikla: () => pencere.kapat() })]);   // p değil: yuvalı açılış ac()'tan p kurulmadan döner
    const govde = blOge("div", "bl-pencere-govde");
    const pen = blOge("div", "bl-pencere", { role: "dialog", "aria-modal": "true", "aria-labelledby": kimlik + "-ad", tabindex: "-1" }, [bas]);
    pen.style.setProperty("--bl-genislik", genislik + "px");

    // Sekmeler: içerikler gövdede birlikte durur, seçili olmayan gizlenir (kutulara yazılan yarım değer kaybolmaz).
    const sekmeListesi = [];      // { ad, dugme, panel }
    let aktif = null;
    function sekmeSec(sekmeAdi) {
      const s = sekmeListesi.find((x) => x.ad === sekmeAdi);
      if (!s) return false;
      if (s === aktif) return true;
      aktif = s;
      for (const x of sekmeListesi) {
        x.dugme.classList.toggle("bl-secili", x === s);
        x.dugme.setAttribute("aria-selected", String(x === s));
        x.dugme.tabIndex = x === s ? 0 : -1;
        x.panel.classList.toggle("bl-gizli", x !== s);
      }
      govde.scrollTop = 0;
      return true;
    }
    if (sekmeler && sekmeler.length) {
      const cubuk = blOge("div", "bl-sekmeler", { role: "tablist" });
      sekmeler.forEach((s, k) => {
        const dugme = blOge("button", "bl-sekme", { type: "button", role: "tab", id: `${kimlik}-sekme-${k}`,
          "aria-controls": `${kimlik}-panel-${k}`, "aria-selected": "false", tabindex: "-1", yazi: s.ad });
        const panel = blOge("div", "bl-sekme-icerik bl-gizli", { role: "tabpanel", id: `${kimlik}-panel-${k}`,
          "aria-labelledby": `${kimlik}-sekme-${k}` }, s.icerik);
        // Odak gelince de seçilir: ← → ile gezerken sekme hemen değişir.
        dinle(dugme, "click", () => sekmeSec(s.ad), BL_PENCERE_MODUL);
        dinle(dugme, "focus", () => sekmeSec(s.ad), BL_PENCERE_MODUL);
        sekmeListesi.push({ ad: s.ad, dugme, panel });
        cubuk.append(dugme);
        govde.append(panel);
      });
      blOkGezinti(cubuk, ".bl-sekme", { yatay: true, gezgin: true });
      pen.append(cubuk);
      if (!sekmeSec(sekme)) sekmeSec(sekmeler[0].ad);
    } else {
      pen.classList.add("bl-sekmesiz");
      if (icerik) govde.append(icerik);
    }
    pen.append(govde);
    if (altSol || altSag) {
      pen.append(blOge("div", "bl-pencere-alt", null,
        [blOge("div", "bl-pencere-alt-sol", null, altSol), blOge("div", "bl-pencere-alt-sag", null, altSag)]));
    }

    // Odak kipinde sağ sütun gizli: yuvadaki pencere görünmez kalırdı, yüzen yola düş.
    const yuva = document.querySelector("[data-pencere-yuva]");
    if (yuva && !yuva.closest(".odak")) return pencereYuvada({ pen, bas, govde, yuva, sekmeSec, kapaninca, oncekiOdak, aktifSekme: () => aktif, ad });

    // Perde: pencerenin arkasını hafifçe karartır, dışarı tıkı yakalar (tık grafiğe gitmez).
    const perde = blOge("div", "bl-perde", { "data-kisayol-kapali": true }, [pen]);
    document.body.append(perde);
    blSizmasin(perde);
    blOdakTuzagi(pen);

    // Yer: pencere hep bütünüyle ekranın içinde kalır.
    const ekran = () => ({ w: document.documentElement.clientWidth, h: document.documentElement.clientHeight });
    const yerlestir = (x, y) => {
      const e = ekran();
      pen.style.left = Math.round(blSinirla(x, 0, e.w - pen.offsetWidth)) + "px";
      pen.style.top = Math.round(blSinirla(y, 0, e.h - pen.offsetHeight)) + "px";
    };
    const sinirdaTut = () => yerlestir(pen.offsetLeft, pen.offsetTop);
    if (pencere._konum) yerlestir(pencere._konum.x, pencere._konum.y);
    else { const e = ekran(); yerlestir((e.w - pen.offsetWidth) / 2, Math.max(16, (e.h - pen.offsetHeight) * 0.4)); }

    // Başlıktan sürükleme (kapat düğmesi hariç).
    let tutus = null;      // { dx, dy }: farenin pencerenin sol üst köşesine uzaklığı
    const birakTutus = () => { tutus = null; pen.classList.remove("bl-suruklenen"); };
    dinle(bas, "pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest("button")) return;
      tutus = { dx: e.clientX - pen.offsetLeft, dy: e.clientY - pen.offsetTop };
      try { bas.setPointerCapture(e.pointerId); } catch { /* yakalanamazsa sürükleme başlığın üstünde sürer */ }
      pen.classList.add("bl-suruklenen");
    }, BL_PENCERE_MODUL);
    dinle(bas, "pointermove", (e) => {
      if (!tutus) return;
      yerlestir(e.clientX - tutus.dx, e.clientY - tutus.dy);
      pencere._konum = { x: pen.offsetLeft, y: pen.offsetTop };
    }, BL_PENCERE_MODUL);
    dinle(bas, "pointerup", birakTutus, BL_PENCERE_MODUL);
    dinle(bas, "pointercancel", birakTutus, BL_PENCERE_MODUL);

    // Dışarı tık: basış da bırakış da perdede olmalı (içeride başlayıp dışarıda biten seçim sürüklemesi kapatmasın).
    // Açık bir açılır kutuyu kapatan tık yalnızca onu kapatır; pencere bir sonraki tıkta kapanır.
    let perdeyeBasildi = false;
    dinle(perde, "pointerdown", (e) => { perdeyeBasildi = e.target === perde && acilirKutu.kapatanOlay !== e; }, BL_PENCERE_MODUL);
    dinle(perde, "click", (e) => {
      if (e.target === perde && perdeyeBasildi) p.kapat();
      perdeyeBasildi = false;
    }, BL_PENCERE_MODUL);

    const birak = [
      // Esc: açık bir açılır kutu varsa önce o kapanır (kendi dinleyicisiyle), pencere sonraki Esc'te.
      dinle(window, "keydown", (e) => {
        if (e.key !== "Escape" || e.isComposing || acilirKutu.acik) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        p.kapat();
      }, BL_PENCERE_MODUL, true),
      dinle(window, "resize", sinirdaTut, BL_PENCERE_MODUL),
    ];
    // Sekme değişince ya da içerik büyüyünce pencerenin boyu değişir; alttan taşmasın.
    const gozcu = new ResizeObserver(guvenli(BL_PENCERE_MODUL, sinirdaTut));
    gozcu.observe(pen);

    function kapat() {
      if (pencere._a !== p) return;
      pencere._a = null;
      // İçindeki bir düğmeye bağlı açılır kutu (renk seçici, şablon menüsü) pencereyle birlikte kapanır.
      const capa = acilirKutu.capa;
      if (capa instanceof Element && perde.contains(capa)) acilirKutu.kapat({ odak: false });
      for (const b of birak) b();
      gozcu.disconnect();
      const odakBurada = perde.contains(document.activeElement) || document.activeElement === document.body;
      perde.remove();
      if (odakBurada && oncekiOdak && oncekiOdak.isConnected) oncekiOdak.focus({ preventScroll: true });
      if (kapaninca) guvenli(BL_PENCERE_MODUL, kapaninca)();
    }

    const p = {
      el: pen, govde, sekmeSec, kapat,
      get acik() { return pencere._a === p; },
      get sekme() { return aktif ? aktif.ad : null; },
      baslikYaz(yazi) { ad.textContent = yazi; },
    };
    pencere._a = p;
    pen.focus({ preventScroll: true });
    return p;
  },
};

// Yuvalı açılış (yukarıda): pencere sayfanın yuvasında panel olarak durur. ac()'ın kurduğu öğeleri alır.
function pencereYuvada({ pen, bas, govde, yuva, sekmeSec, kapaninca, oncekiOdak, aktifSekme, ad }) {
  pen.classList.add("bl-yuvada");
  pen.setAttribute("data-kisayol-kapali", "");
  pen.removeAttribute("aria-modal");
  // Genişlik: sayfanın yuvası belirler (replay: sağ sütunun genişliği; sütun açıkken grafik yeniden boyutlanmaz).
  yuva.append(pen);
  olay.yay("sagYuva");
  blSizmasin(pen);
  blOdakTuzagi(pen);

  // Dışarı tık: paneli kapatır ve o tık başka bir şeye geçmez (eskiden perde yutuyordu). Açık bir açılır kutu
  // (renk seçici, şablon menüsü) varsa tık önce onu kapatır; panel bir sonraki tıkta kapanır.
  let yutulacakTik = false;
  const disari = (e) => !pen.contains(e.target) && !e.target.closest?.(".bl-acilir, #sag-boyut, #sag-dugme");
  const birak = [
    dinle(window, "pointerdown", (e) => {
      if (pencere._a !== p || acilirKutu.acik || acilirKutu.kapatanOlay === e || !disari(e)) return;
      e.preventDefault(); e.stopPropagation();
      yutulacakTik = true;
      p.kapat();
    }, BL_PENCERE_MODUL, true),
    dinle(window, "mousedown", (e) => { if (yutulacakTik) { e.preventDefault(); e.stopPropagation(); } }, BL_PENCERE_MODUL, true),
    dinle(window, "click", (e) => { if (yutulacakTik) { yutulacakTik = false; e.preventDefault(); e.stopPropagation(); } }, BL_PENCERE_MODUL, true),
    dinle(window, "keydown", (e) => {
      if (pencere._a !== p || e.key !== "Escape" || e.isComposing || acilirKutu.acik) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      p.kapat();
    }, BL_PENCERE_MODUL, true),
  ];

  function kapat() {
    if (pencere._a !== p) return;
    pencere._a = null;
    const capa = acilirKutu.capa;
    if (capa instanceof Element && pen.contains(capa)) acilirKutu.kapat({ odak: false });
    // Tıkın yutulması bir sonraki karede bırakılır (tık hiç gelmezse sonraki gerçek tık yutulmasın).
    requestAnimationFrame(() => setTimeout(() => {
      yutulacakTik = false;
      for (const b of birak) b();
    }));
    const odakBurada = pen.contains(document.activeElement) || document.activeElement === document.body;
    pen.remove();
    olay.yay("sagYuva");
    if (odakBurada && oncekiOdak && oncekiOdak.isConnected) oncekiOdak.focus({ preventScroll: true });
    if (kapaninca) guvenli(BL_PENCERE_MODUL, kapaninca)();
  }

  const p = {
    el: pen, govde, sekmeSec, kapat, yuvada: true,
    get acik() { return pencere._a === p; },
    get sekme() { const a = aktifSekme(); return a ? a.ad : null; },
    baslikYaz(yazi) { ad.textContent = yazi; },
  };
  pencere._a = p;
  pen.focus({ preventScroll: true });
  return p;
}

modulHazir("pencere");
