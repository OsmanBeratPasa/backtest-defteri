"use strict";

// Bileşenler: açılır kutu ve küçük kontroller (renk düğmesi, kalınlık ve çizgi tipi seçici, onay kutusu, sayı
// kutusu, kaydırıcı, düğmeler). Çizim araçlarının özelleştirme arayüzü bu yapı taşlarından kurulur.
// Arayüzün tamamı js/bilesen/OKU.md'de; kullanan o dosyayı okur, bu dosyanın içini bilmesi gerekmez.
//
// Bağımlılık: ortak.js (sayiOku, kacis), js/cekirdek.js (dinle, guvenli), css/bilesen.css ve sayfanın CSS
// değişkenleri. Öğelerini kendisi kurar, sayfaya HTML eklenmesi gerekmez. Sınıf adları "bl-" ile, bu dosyanın
// yardımcı adları "bl" ile başlar (sayfanın ortak kapsamında başka dosyalarla çakışmasın). Öbür bileşen
// dosyaları (renk-secici, pencere, sablon-menu) buradaki yardımcıları yalnızca çağrı anında kullanır:
// dördü de yüklü olmalı, sıraları önemli değil.

const BL_MODUL = "kontroller";

// ─── Yardımcılar ─────────────────────────────────────────────────────────────
const blSinirla = (x, alt, ust) => Math.max(alt, Math.min(ust, x));

// Öğe kurar: blOge("button", "bl-dugme", { type: "button", yazi: "Tamam" }, [çocuk, …]).
// ozellik: öznitelikler; "yazi" metin, "html" iç HTML olarak yazılır; null/false olan atlanır.
function blOge(ad, sinif, ozellik, cocuklar) {
  const el = document.createElement(ad);
  if (sinif) el.className = sinif;
  for (const [a, d] of Object.entries(ozellik || {})) {
    if (d == null || d === false) continue;
    if (a === "yazi") el.textContent = d;
    else if (a === "html") el.innerHTML = d;
    else el.setAttribute(a, d === true ? "" : d);
  }
  for (const c of [].concat(cocuklar || [])) if (c != null) el.append(c);
  return el;
}

// "#abc", "abc", "#AABBCC" → "#aabbcc"; renk değilse null.
function blHex(s) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(s ?? "").trim());
  if (!m) return null;
  const h = m[1].toLowerCase();
  return "#" + (h.length === 3 ? [...h].map((c) => c + c).join("") : h);
}

// "#rrggbb" + saydamlık (0 görünmez … 1 dolu) → "rgba(r, g, b, a)": canvas'ta ve CSS'te doğrudan kullanılır.
function blRgba(hex, saydamlik = 1) {
  const n = parseInt((blHex(hex) || "#000000").slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${saydamlik})`;
}

const BL_IKON = {
  ok: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5L8 10l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  yukari: '<svg viewBox="0 0 10 6" aria-hidden="true"><path d="M2 4.5L5 1.5l3 3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  asagi: '<svg viewBox="0 0 10 6" aria-hidden="true"><path d="M2 1.5L5 4.5l3-3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  kapat: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  arti: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  cop: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 6h10M8 6V4.5h4V6M6.5 6l.7 10h5.6l.7-10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
};
// İkon: tam bir <svg> ya da (çizim araçlarındaki gibi) 20×20'lik bir viewBox'ın içi olabilir.
const blSvg = (ikon) => (/^\s*<svg/i.test(ikon) ? ikon : `<svg viewBox="0 0 20 20" aria-hidden="true">${ikon}</svg>`);

// Kısa açıklama. Sayfada ipucu kutusu varsa (#ipucu; data-ipucu ile çalışır, hemen açılır) onu, yoksa
// tarayıcının kendi "title" kutusunu kullanır.
function blIpucu(el, yazi) {
  if (!yazi) return;
  if (document.getElementById("ipucu")) el.dataset.ipucu = yazi; else el.title = yazi;
}

// Kutunun (açılır kutu, pencere) içindeki tuş ve fare olayları sayfaya çıkmaz: document'taki kısayol ve tıklama
// dinleyicileri bunları görmez. Yakalama evresinde dinleyenler yine görür; onlar için kapsayıcıda
// data-kisayol-kapali işareti durur (OKU.md "Sayfanın uyması gereken").
const BL_ICERDE_KALAN = ["keydown", "keyup", "keypress", "pointerdown", "mousedown", "click", "dblclick", "contextmenu", "wheel"];
function blSizmasin(el) {
  for (const o of BL_ICERDE_KALAN) {
    dinle(el, o, (e) => e.stopPropagation(), BL_MODUL, o === "wheel" ? { passive: true } : undefined);
  }
}

// Düğme odaktayken Boşluk/Enter onu çalıştırır; aynı tuş sayfanın kısayoluna da gitmesin (Boşluk = oynat).
function blDugmeTuslari(el) {
  dinle(el, "keydown", (e) => { if (e.key === " " || e.key === "Enter") e.stopPropagation(); }, BL_MODUL);
}

const BL_ODAKLANIR = "button, input, select, textarea, a[href], [tabindex]";
const blOdaklanabilir = (kap) => [...kap.querySelectorAll(BL_ODAKLANIR)]
  .filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);

// Tab kutunun içinde döner: son öğeden sonra ilke, Shift+Tab ile ilkten sona.
function blOdakTuzagi(kap) {
  dinle(kap, "keydown", (e) => {
    if (e.key !== "Tab") return;
    const liste = blOdaklanabilir(kap);
    if (!liste.length) { e.preventDefault(); return; }
    const ilk = liste[0], son = liste[liste.length - 1], simdi = document.activeElement;
    if (e.shiftKey && (simdi === ilk || simdi === kap)) { e.preventDefault(); son.focus(); }
    else if (!e.shiftKey && simdi === son) { e.preventDefault(); ilk.focus(); }
  }, BL_MODUL);
}

// Ok tuşlarıyla gezinme: kap içinde `secici`ye uyan öğeler arasında odağı taşır. sutun > 1: ızgara (dört yön);
// değilse tek sıra (yatay: ← →, dikey: ↑ ↓). Home/End başa ve sona. gezgin: Tab sırasında kümeden yalnızca bir
// öğe durur (palet gibi kalabalık kümeler); odak taşındıkça o öğe değişir.
function blOkGezinti(kap, secici, { sutun = 1, yatay = false, gezgin = false } = {}) {
  dinle(kap, "keydown", (e) => {
    const simdi = e.target.closest?.(secici);
    if (!simdi || e.ctrlKey || e.metaKey || e.altKey) return;
    const ogeler = [...kap.querySelectorAll(secici)].filter((o) => !o.disabled && o.getClientRects().length);
    const k = ogeler.indexOf(simdi);
    const izgara = sutun > 1;
    const adim = {
      ArrowRight: izgara || yatay ? 1 : 0, ArrowLeft: izgara || yatay ? -1 : 0,
      ArrowDown: izgara ? sutun : yatay ? 0 : 1, ArrowUp: izgara ? -sutun : yatay ? 0 : -1,
    }[e.key];
    let yeni;
    if (e.key === "Home") yeni = 0;
    else if (e.key === "End") yeni = ogeler.length - 1;
    else if (adim) yeni = k + adim;
    else return;
    e.preventDefault();
    if (k < 0 || yeni < 0 || yeni >= ogeler.length) return;      // kenarda durur
    if (gezgin) { simdi.tabIndex = -1; ogeler[yeni].tabIndex = 0; }
    ogeler[yeni].focus();
  }, BL_MODUL);
}

// Çapanın ekrandaki yeri. Çapa bir öğe ya da { x, y } noktası (ör. sağ tık konumu) olabilir.
function blYer(capa) {
  if (capa instanceof Element) return capa.isConnected ? capa.getBoundingClientRect() : null;
  return { left: capa.x, right: capa.x, top: capa.y, bottom: capa.y };
}

// ─── Açılır kutu ─────────────────────────────────────────────────────────────
// Bir düğmeye (çapaya) bağlı yüzen kutu. Aynı anda yalnızca biri açıktır; dışına tıklayınca ve Esc ile kapanır;
// ekrandan taşmaz (altta yer yoksa üste açılır, yana sığmazsa kaydırılır, boyu sığmazsa içi kayar).
// Renk seçici, şablon menüsü ve seçim listeleri bunu kullanır.
const acilirKutu = {
  _a: null,            // açık kutu: { kutu, capa, secenek, yer, odak, birak }
  kapatanOlay: null,   // kutuyu dış tıkla kapatan son olay: pencere aynı tıkla kendini de kapatmasın diye bakar

  get acik() { return !!acilirKutu._a; },
  get capa() { return acilirKutu._a ? acilirKutu._a.capa : null; },
  acikMi(capa) { return !!acilirKutu._a && acilirKutu._a.capa === capa; },

  // Açtıysa true. Aynı çapada zaten açıksa kapatır ve false döner (düğmeye ikinci tık kapatır); secenek.yeniden
  // verilirse kapatmak yerine baştan açar.
  ac(capa, icerik, secenek = {}) {
    if (acilirKutu.acikMi(capa) && !secenek.yeniden) { acilirKutu.kapat(); return false; }
    const yer = blYer(capa);     // öncekini kapatmak çapayı sayfadan çıkarabilir (çapa onun içindeyse): yeri önce alınır
    acilirKutu.kapat({ odak: false });

    const kutu = blOge("div", "bl-acilir" + (secenek.sinif ? " " + secenek.sinif : ""),
      { tabindex: "-1", role: secenek.rol || "dialog", "aria-label": secenek.etiket, "data-kisayol-kapali": true }, [icerik]);
    const ogeMi = capa instanceof Element;
    // Çapa açık bir <dialog> içindeyse kutu da oraya girer: dışarıda kalsa pencerenin ardında ve etkisiz olurdu.
    ((ogeMi && capa.closest("dialog[open]")) || document.body).append(kutu);
    const a = acilirKutu._a = { kutu, capa, secenek, yer, odak: ogeMi && capa.matches(BL_ODAKLANIR) ? capa : document.activeElement };
    blSizmasin(kutu);
    blOdakTuzagi(kutu);
    a.birak = [
      // Dışarı tık: yakalama evresinde, tıklanan şey olayı durdursa da görülür. Tık yoluna devam eder
      // (grafiğe tıklamak hem kutuyu kapatır hem grafikte işlenir). Çapaya tık burada sayılmaz; onu ac() kapatır.
      dinle(document, "pointerdown", (e) => {
        if (kutu.contains(e.target) || (ogeMi && capa.contains(e.target))) return;
        acilirKutu.kapatanOlay = e;
        acilirKutu.kapat({ odak: false });
      }, BL_MODUL, true),
      // Esc yalnızca bu kutuyu kapatır: sayfanın öbür Esc dinleyicileri (seçimi bırak, çizimi iptal) çalışmaz.
      dinle(window, "keydown", (e) => {
        if (e.key !== "Escape" || e.isComposing) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        acilirKutu.kapat();
      }, BL_MODUL, true),
      dinle(window, "resize", () => acilirKutu.konumla(), BL_MODUL),
      dinle(window, "scroll", (e) => { if (!kutu.contains(e.target)) acilirKutu.konumla(); }, BL_MODUL, true),
    ];
    acilirKutu.konumla();
    (secenek.odak || kutu).focus({ preventScroll: true });
    return true;
  },

  // odak: false → odağı çapaya geri verme (dış tıkta odağı tıklanan yer alır).
  kapat({ odak = true } = {}) {
    const a = acilirKutu._a;
    if (!a) return;
    acilirKutu._a = null;
    for (const b of a.birak) b();
    const odakIcerde = a.kutu.contains(document.activeElement);
    a.kutu.remove();
    if (odak && odakIcerde && a.odak && a.odak.isConnected) a.odak.focus({ preventScroll: true });
    if (a.secenek.kapaninca) guvenli(BL_MODUL, a.secenek.kapaninca)();
  },

  // İçeriğin boyu değiştiyse (satır eklendi, bölüm açıldı) yeniden yerleştirir. Pencere boyutu değişince ve
  // sayfa kayınca kendiliğinden çağrılır.
  konumla() {
    const a = acilirKutu._a;
    if (!a) return;
    const c = a.yer = blYer(a.capa) || a.yer;      // çapa sayfadan çıktıysa son bilinen yeri
    if (!c) return;
    const { kutu, secenek } = a, PAY = 8, bosluk = secenek.bosluk ?? 4;
    const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    const kayma = kutu.scrollTop;
    kutu.style.maxHeight = "";
    const w = kutu.offsetWidth;
    let h = kutu.offsetHeight;
    // Yön: istenen tarafa sığıyorsa oraya; sığmıyorsa hangi tarafta yer çoksa oraya.
    const alt = vh - c.bottom - bosluk - PAY, ust = c.top - bosluk - PAY;
    const asagi = secenek.yon === "ust" ? !(h <= ust || ust >= alt) : h <= alt || alt >= ust;
    const yerVar = Math.max(120, asagi ? alt : ust);
    if (h > yerVar) { kutu.style.maxHeight = yerVar + "px"; h = yerVar; }
    const x = secenek.hiza === "sag" ? c.right - w : secenek.hiza === "orta" ? (c.left + c.right - w) / 2 : c.left;
    const y = asagi ? c.bottom + bosluk : c.top - bosluk - h;
    kutu.style.left = Math.round(blSinirla(x, PAY, vw - w - PAY)) + "px";
    kutu.style.top = Math.round(blSinirla(y, PAY, vh - h - PAY)) + "px";
    kutu.dataset.yon = asagi ? "alt" : "ust";
    kutu.scrollTop = kayma;
  },
};

// ─── Düğmeler ────────────────────────────────────────────────────────────────
// Yalnızca ikonlu kare düğme. ikon: <svg>…</svg> ya da 20×20 viewBox'ın içi. Açık/kapalı gösteren düğmede
// durum çağıranındır: el.classList.toggle("bl-aktif", …).
function ikonDugme({ ikon = "", baslik = "", tikla, aktif = false, sinif = "" } = {}) {
  const el = blOge("button", `bl-ikon-dugme ${aktif ? "bl-aktif " : ""}${sinif}`.trim(), { type: "button", "aria-label": baslik, html: blSvg(ikon) });
  blIpucu(el, baslik);
  blDugmeTuslari(el);
  if (tikla) dinle(el, "click", (e) => tikla(e), BL_MODUL);
  return el;
}

// Yazılı düğme. birincil: mavi (pencerenin "Tamam"ı); ok: sağında ▾ (menü açan düğme, "Şablon ▾").
function yaziDugme({ yazi = "", tikla, birincil = false, ok = false, ikon, baslik, sinif = "" } = {}) {
  const el = blOge("button", `bl-dugme ${birincil ? "bl-birincil " : ""}${sinif}`.trim(), { type: "button" }, [
    ikon ? blOge("span", "bl-dugme-ikon", { html: blSvg(ikon) }) : null,
    blOge("span", "bl-dugme-yazi", { yazi }),
    ok ? blOge("span", "bl-dugme-ok", { html: BL_IKON.ok }) : null,
  ]);
  blIpucu(el, baslik);
  blDugmeTuslari(el);
  if (tikla) dinle(el, "click", (e) => tikla(e), BL_MODUL);
  return el;
}

// ─── Renk düğmesi ────────────────────────────────────────────────────────────
// Küçük renk karesi; tıklayınca renk seçici açılır. saydamlik verilirse (0–1) kare damalı zemin üstünde boyanır ve
// seçicide kaydırıcı çıkar; verilmezse degisince'nin ikinci argümanı undefined gelir.
function renkDugmesi({ renk: ilkRenk = "#2962ff", saydamlik, degisince, baslik = "Renk", sinif = "" } = {}) {
  let r = blHex(ilkRenk) || "#000000", s = saydamlik == null ? undefined : blSinirla(Number(saydamlik) || 0, 0, 1);
  const boya = blOge("span", "bl-renk-boya");
  const el = blOge("button", `bl-renk-dugme ${sinif}`.trim(), { type: "button", "aria-label": baslik, "aria-haspopup": "dialog" }, [boya]);
  blIpucu(el, baslik);
  blDugmeTuslari(el);
  const yaz = () => {
    el.dataset.renk = r;
    el.classList.toggle("bl-saydamli", s != null);
    boya.style.setProperty("--bl-boya", s == null ? r : blRgba(r, s));
  };
  yaz();
  dinle(el, "click", () => {
    const acildi = renkSecici.ac(el, {
      renk: r, saydamlik: s,
      degisince(yeniRenk, yeniSaydamlik) {
        r = yeniRenk; s = yeniSaydamlik;
        yaz();
        if (degisince) degisince(r, s);
      },
      kapaninca: () => el.setAttribute("aria-expanded", "false"),
    });
    el.setAttribute("aria-expanded", String(acildi));
  }, BL_MODUL);
  el.degerAl = () => ({ renk: r, saydamlik: s });
  el.degerYaz = (yeniRenk, yeniSaydamlik) => {
    r = blHex(yeniRenk) || r;
    if (yeniSaydamlik != null) s = blSinirla(Number(yeniSaydamlik) || 0, 0, 1);
    yaz();
  };
  return el;
}

// ─── Seçim listesi ───────────────────────────────────────────────────────────
// Açılır liste: düğmede seçili olan, tıklayınca seçenekler. secenekler: [{ deger, yazi, ornek }]; ornek küçük bir
// çizimdir (HTML/SVG), verilirse düğmede yazı yerine o görünür. Kalınlık ve çizgi tipi seçicileri bununla kurulur.
// Klavye: düğmedeyken ↑ ↓ değeri doğrudan değiştirir, Enter listeyi açar; listede ↑ ↓ gezer, Enter seçer.
function secimListesi({ deger, secenekler = [], degisince, baslik = "", sinif = "" } = {}) {
  let simdi = deger;
  const gosterge = blOge("span", "bl-secim-deger");
  const el = blOge("button", `bl-secim ${sinif}`.trim(), { type: "button", "aria-label": baslik, "aria-haspopup": "listbox", "aria-expanded": "false" },
    [gosterge, blOge("span", "bl-secim-ok", { html: BL_IKON.ok })]);
  blIpucu(el, baslik);
  const yaziOf = (s) => kacis(s.yazi ?? s.deger);
  const yaz = () => {
    const s = secenekler.find((x) => x.deger === simdi);
    gosterge.innerHTML = s ? s.ornek || yaziOf(s) : kacis(simdi ?? "");
    el.dataset.deger = String(simdi);
  };
  const sec = (d) => {
    if (d === simdi) return;
    simdi = d;
    yaz();
    if (degisince) guvenli(BL_MODUL, degisince)(simdi);
  };
  yaz();

  dinle(el, "click", () => {
    if (acilirKutu.acikMi(el)) return acilirKutu.kapat();
    const liste = blOge("div", "bl-liste", { role: "listbox", "aria-label": baslik });
    for (const s of secenekler) {
      const satir = blOge("button", "bl-liste-satir", { type: "button", role: "option", "aria-selected": String(s.deger === simdi), "data-deger": String(s.deger) }, [
        s.ornek ? blOge("span", "bl-liste-ornek", { html: s.ornek }) : null,
        blOge("span", "bl-liste-yazi", { html: yaziOf(s) }),
      ]);
      dinle(satir, "click", () => { acilirKutu.kapat(); sec(s.deger); }, BL_MODUL);
      liste.append(satir);
    }
    blOkGezinti(liste, ".bl-liste-satir");
    acilirKutu.ac(el, liste, {
      sinif: "bl-acilir-liste", rol: "presentation",
      odak: liste.querySelector('[aria-selected="true"]') || liste.firstElementChild,
      kapaninca: () => el.setAttribute("aria-expanded", "false"),
    });
    el.setAttribute("aria-expanded", "true");
  }, BL_MODUL);

  dinle(el, "keydown", (e) => {
    if (e.key === " " || e.key === "Enter") return e.stopPropagation();
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    e.stopPropagation();
    const k = secenekler.findIndex((x) => x.deger === simdi) + (e.key === "ArrowDown" ? 1 : -1);
    if (secenekler[k]) sec(secenekler[k].deger);
  }, BL_MODUL);

  el.degerAl = () => simdi;
  el.degerYaz = (d) => { simdi = d; yaz(); };
  return el;
}

// Çizgi örneği: seçicilerde düğmenin ve satırın içindeki küçük çizgi.
const BL_CIZGI_DESENI = { duz: "", kesik: "6 4", nokta: "1.5 4" };
function blCizgiOrnegi(kalinlik, tip) {
  const desen = BL_CIZGI_DESENI[tip];
  return `<svg class="bl-cizgi-ornek" viewBox="0 0 40 12" aria-hidden="true"><line x1="2" y1="6" x2="38" y2="6" stroke="currentColor" ` +
    `stroke-width="${kalinlik}"${desen ? ` stroke-dasharray="${desen}"` : ""}${tip === "nokta" ? ' stroke-linecap="round"' : ""}/></svg>`;
}

// Çizgi kalınlığı (piksel). deger: 1–4.
function kalinlikSecici({ deger = 1, degisince, baslik = "Kalınlık", secenekler = [1, 2, 3, 4], sinif = "" } = {}) {
  return secimListesi({
    deger, degisince, baslik, sinif,
    secenekler: secenekler.map((k) => ({ deger: k, yazi: `${k} px`, ornek: blCizgiOrnegi(k, "duz") })),
  });
}

// Çizgi tipi. deger: "duz" | "kesik" | "nokta".
function cizgiTipiSecici({ deger = "duz", degisince, baslik = "Çizgi tipi", sinif = "" } = {}) {
  return secimListesi({
    deger, degisince, baslik, sinif,
    // Noktalı örnek biraz kalın çizilir: 1,5 pikselde noktalar seçilmiyor.
    secenekler: [["duz", "Düz"], ["kesik", "Kesik"], ["nokta", "Noktalı"]]
      .map(([d, yazi]) => ({ deger: d, yazi, ornek: blCizgiOrnegi(d === "nokta" ? 2 : 1.5, d) })),
  });
}

// ─── Onay kutusu ─────────────────────────────────────────────────────────────
function onayKutusu({ deger = false, yazi = "", degisince, baslik, sinif = "" } = {}) {
  const girdi = blOge("input", "bl-onay-girdi", { type: "checkbox", "aria-label": yazi ? null : baslik });
  girdi.checked = !!deger;
  const el = blOge("label", `bl-onay ${sinif}`.trim(), null, [girdi, yazi ? blOge("span", "bl-onay-yazi", { yazi }) : null]);
  if (!yazi) blIpucu(el, baslik);
  dinle(girdi, "change", () => { if (degisince) degisince(girdi.checked); }, BL_MODUL);
  el.degerAl = () => girdi.checked;
  el.degerYaz = (d) => { girdi.checked = !!d; };
  return el;
}

// ─── Sayı kutusu ─────────────────────────────────────────────────────────────
// Virgül de nokta da ondalık ayracı olur (sayiOku). Yazarken her geçerli sayı anında uygulanır. Geçersiz ya da
// min–max dışı yazılınca kenar kızarır ve değer düzenlemeden önceki hâline döner (yazı kalır, düzeltilebilsin);
// kutudan çıkınca yazı da o değere döner. ↑ ↓ ve kenardaki oklar adim kadar değiştirir.
const blOndalik = (x) => (String(x).split(".")[1] || "").length;
function sayiKutusu({ deger = 0, adim = 1, min = -Infinity, max = Infinity, degisince, baslik, genislik, sinif = "" } = {}) {
  let simdi = Number(deger);
  let eski = simdi;      // düzenleme başlamadan önceki değer: yazı geçersizleşince buna dönülür
  const girdi = blOge("input", "bl-girdi bl-sayi-girdi", { type: "text", inputmode: "decimal", autocomplete: "off", spellcheck: "false", "aria-label": baslik });
  const yukari = blOge("button", "bl-sayi-ok", { type: "button", tabindex: "-1", "aria-label": "Artır", html: BL_IKON.yukari });
  const asagi = blOge("button", "bl-sayi-ok", { type: "button", tabindex: "-1", "aria-label": "Azalt", html: BL_IKON.asagi });
  const el = blOge("span", `bl-sayi ${sinif}`.trim(), null, [girdi, blOge("span", "bl-sayi-oklar", null, [yukari, asagi])]);
  if (genislik) el.style.width = genislik + "px";
  blIpucu(el, baslik);

  const gecerli = (v) => Number.isFinite(v) && v >= min && v <= max;
  const hata = (h) => { el.classList.toggle("bl-hatali", h); girdi.setAttribute("aria-invalid", String(h)); };
  const yaz = () => { girdi.value = String(simdi); hata(false); };
  const ata = (v) => {
    if (v === simdi) return;
    simdi = v;
    if (degisince) guvenli(BL_MODUL, degisince)(simdi);
  };
  const adimla = (yon) => {
    const yazili = sayiOku(girdi.value), taban = gecerli(yazili) ? yazili : simdi;
    // Kayan nokta artığı kalmasın (0.1 + 0.2): adımın ve tabanın ondalık basamağı kadar yuvarlanır.
    const v = blSinirla(Number((taban + yon * adim).toFixed(Math.max(blOndalik(adim), blOndalik(taban)))), min, max);
    girdi.value = String(v);
    hata(false);
    ata(v);
    eski = v;
  };
  yaz();

  dinle(girdi, "focus", () => { eski = simdi; }, BL_MODUL);
  dinle(girdi, "input", () => {
    const v = sayiOku(girdi.value), iyi = gecerli(v);
    hata(!iyi);
    ata(iyi ? v : eski);
  }, BL_MODUL);
  dinle(girdi, "blur", () => { if (!gecerli(sayiOku(girdi.value))) yaz(); }, BL_MODUL);
  dinle(girdi, "keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); adimla(e.key === "ArrowUp" ? 1 : -1); }
    else if (e.key === "Enter") { eski = simdi; yaz(); girdi.select(); }      // Enter onaylar; geçersiz yazı son değere döner
  }, BL_MODUL);
  for (const [dugme, yon] of [[yukari, 1], [asagi, -1]]) {
    dinle(dugme, "mousedown", (e) => e.preventDefault(), BL_MODUL);     // odak kutuda kalsın
    dinle(dugme, "click", () => { adimla(yon); girdi.focus(); }, BL_MODUL);
  }
  el.girdi = girdi;
  el.degerAl = () => simdi;
  el.degerYaz = (d) => { simdi = eski = Number(d); yaz(); };
  return el;
}

// ─── Kaydırıcı ───────────────────────────────────────────────────────────────
// Sürüklerken de geri çağırır. Klavye: ← → (tarayıcının kendi davranışı).
function kaydirici({ deger = 0, min = 0, max = 100, adim = 1, degisince, baslik, sinif = "" } = {}) {
  const el = blOge("input", `bl-kaydirici ${sinif}`.trim(), { type: "range", min, max, step: adim, "aria-label": baslik });
  const oran = () => el.style.setProperty("--bl-oran", ((Number(el.value) - min) / (max - min || 1)) * 100 + "%");
  el.value = deger;
  oran();
  blIpucu(el, baslik);
  dinle(el, "input", () => { oran(); if (degisince) degisince(Number(el.value)); }, BL_MODUL);
  el.degerAl = () => Number(el.value);
  el.degerYaz = (d) => { el.value = d; oran(); };
  return el;
}

modulHazir("kontroller");
