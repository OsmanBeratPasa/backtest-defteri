"use strict";

// Arayüzün ortak parçaları: kısayol kapısı, açılır menülerde Esc, ipucu, sağ panel. js/replay.js'ten sonra yüklenir.

// ─── Kısayol kapısı ──────────────────────────────────────────────────────────
// Bileşenler (js/bilesen/): açık her açılır kutu ve pencere data-kisayol-kapali özniteliğini taşır. O sırada
// sayfanın hiçbir klavye kısayolu çalışmaz: tuş açık olan kutuya aittir.
const bilesenAcik = () => !!document.querySelector("[data-kisayol-kapali]");

// Tek harfli kısayollar (R js/replay.js'te, araç harfleri js/cizim/cubuk.js'te) şu durumlarda çalışmaz: yazı
// kutusuna ya da açılır listeye yazılırken (harf oraya aittir), Fib ayar penceresi ya da bir bileşen açıkken, ve
// Ctrl/Alt/Cmd ile basılınca (Ctrl+R sayfayı yenilesin, Ctrl+F arasın: tarayıcının kendi kısayolları bozulmasın).
function kisayolaKapali(e) {
  return e.ctrlKey || e.metaKey || e.altKey || !!e.target.closest?.("input, select, textarea, [contenteditable]") ||
    !!document.querySelector("dialog[open]") || bilesenAcik();
}

// Açık bir açılır menü (Göstergeler, ?) varken Esc yalnızca onu kapatır: aynı tuş seçili çizimi
// bırakmasın, yarım çizimi ya da replay başlangıç seçimini bozmasın. Pencerede yakalama evresinde
// dinlenir, yani sayfadaki bütün öbür klavye dinleyicilerinden önce çalışır. Bir bileşen açıksa Esc onundur
// (bileşenler de pencerede yakalama evresinde dinler; bu dinleyici onlardan önce eklendiği için çekilir).
dinle(window, "keydown", (e) => {
  if (e.key !== "Escape" || bilesenAcik()) return;
  const acik = document.querySelector("[popover]:popover-open");
  if (!acik) return;
  acik.hidePopover();
  e.preventDefault();
  e.stopImmediatePropagation();
}, "arayuz", true);

// ─── İpucu ───────────────────────────────────────────────────────────────────
// data-ipucu taşıyan düğmenin üstüne gelince adı, kısayol tuşu (data-tus) ve kısa açıklaması (data-ek) küçük koyu bir kutuda
// hemen görünür; tarayıcının geç açılan, sade "title" kutusu yerine (TradingView'deki gibi). Tek bir öğe
// kullanılır. Sol araç çubuğunda düğmenin sağına, başka yerde altına konur; ekranın kenarından taşmaz.
const ipucu = { el: $("#ipucu"), hedef: null };
function ipucuGoster(hedef) {
  ipucu.hedef = hedef;
  const el = ipucu.el, d = hedef.dataset;
  // Adın sağında kısayol tuşu (data-tus), altında kısa açıklama (data-ek)
  el.innerHTML = `<div class="ipucu-bas"><span>${kacis(d.ipucu)}</span>` +
    (d.tus ? `<kbd>${kacis(d.tus)}</kbd>` : "") + `</div>` + (d.ek ? `<div class="ek">${kacis(d.ek)}</div>` : "");
  el.hidden = false;
  // Ölçmeden önce sol üste: önceki yerinde ekranın kenarına yakınsa kutu daralıp yanlış ölçülür.
  el.style.left = "0px";
  el.style.top = "0px";
  const r = hedef.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  const yanda = !!hedef.closest("#araclar");
  // Alt şeritteki düğmelerin ipucu üstünde açılır (altında ekran biter).
  const ustte = !yanda && !!hedef.closest("#serit");
  const x = yanda ? r.right + 8 : r.left + r.width / 2 - w / 2;
  const y = yanda ? r.top + r.height / 2 - h / 2 : ustte ? r.top - h - 6 : r.bottom + 6;
  el.style.left = Math.max(4, Math.min(innerWidth - w - 4, x)) + "px";
  el.style.top = Math.max(4, Math.min(innerHeight - h - 4, y)) + "px";
}
function ipucuGizle() {
  if (!ipucu.hedef) return;
  ipucu.hedef = null;
  ipucu.el.hidden = true;
}
dinle(document, "pointerover", (e) => {
  const h = e.target.closest?.("[data-ipucu]");
  if (h === ipucu.hedef) return;
  if (h) ipucuGoster(h); else ipucuGizle();
}, "arayuz");
// Basınca, tuşa basınca ya da pencereden çıkınca kalkar (açılan menünün üstünde kalmasın).
dinle(document, "pointerdown", ipucuGizle, "arayuz", true);
dinle(document, "keydown", ipucuGizle, "arayuz", true);
dinle(window, "blur", ipucuGizle, "arayuz");

// ─── Sağ panel ───────────────────────────────────────────────────────────────
const sagSekmeler = () => [...$("#sag-sekmeler").querySelectorAll("[data-bolum]")];
const sagOlayListesi = $("#olay-liste");
let sagSonOkunan = 0;

function sagOlayNoktasiYaz() {
  const sayac = typeof olaylar === "undefined" ? 0 : olaylar.sayac;
  const sekme = $("#sag-sekme-olaylar");
  const dugme = $("#sag-dugme");
  const yuvaAcik = !!$("#sag-panel").firstElementChild;
  if (sagSutunAcik() && !yuvaAcik && sekme.getAttribute("aria-selected") === "true") sagSonOkunan = sayac;
  const okunmamis = sayac > sagSonOkunan;
  sekme.querySelector(".sag-nokta").hidden = !okunmamis;
  sekme.setAttribute("aria-label", okunmamis ? "Olaylar, okunmamış olay var" : "Olaylar");
  const ustNokta = okunmamis && !sagSutunAcik() && !yuvaAcik;
  dugme.querySelector(".sag-nokta").hidden = !ustNokta;
  dugme.setAttribute("aria-label", ustNokta ? dugme.dataset.ipucu + ", okunmamış olay var" : dugme.dataset.ipucu);
}

function simgeSeritYaz() {
  const dugmeler = sagSekmeler();
  const tercih = ayar.sagSekme ?? (ayar.risk?.acik === true ? "risk" : "emir");
  const secili = dugmeler.find((d) => d.dataset.bolum === tercih) || dugmeler[0];
  for (const dugme of dugmeler) {
    const etkin = dugme === secili;
    dugme.setAttribute("role", "tab");
    dugme.setAttribute("aria-selected", String(etkin));
    dugme.tabIndex = etkin ? 0 : -1;
    const bolum = document.getElementById(dugme.dataset.bolum);
    if (bolum) bolum.hidden = !etkin;
  }
  sagOlayNoktasiYaz();
}
function sagSekmeSec(bolum) {
  if (!sagSekmeler().some((d) => d.dataset.bolum === bolum)) return;
  if (ayar.sagSekme !== bolum) { ayar.sagSekme = bolum; ayarKaydet(); }
  simgeSeritYaz();
  olay.yay("sagPanel");
}
// Modüllerin aç/kapa davranışı korunur. Sekmeler doğrudan bölüm seçer.
function simgeSeritSec(bolum) {
  const dugme = sagSekmeler().find((d) => d.dataset.bolum === bolum);
  if (!dugme) return;
  if (sagSutunAcik() && dugme.getAttribute("aria-selected") === "true") {
    sagSutun(false, true);
    return;
  }
  sagSekmeSec(bolum);
  if (!sagSutunAcik()) sagSutun(true, true);
}
dinle("#sag-sekmeler", "click", (e) => {
  const dugme = e.target.closest?.("[data-bolum]");
  if (dugme) sagSekmeSec(dugme.dataset.bolum);
}, "arayuz");
dinle("#sag-sekmeler", "keydown", (e) => {
  const yon = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
  if (!yon && e.key !== "Home" && e.key !== "End") return;
  const dugmeler = sagSekmeler();
  const i = dugmeler.indexOf(e.target);
  if (i < 0) return;
  e.preventDefault();
  e.stopPropagation();
  const s = e.key === "Home" ? dugmeler[0] : e.key === "End" ? dugmeler.at(-1) : dugmeler[(i + yon + dugmeler.length) % dugmeler.length];
  sagSekmeSec(s.dataset.bolum);
  s.focus();
}, "arayuz");
for (const alan of ["#sag", "#sag-dugme", "#ust-araclar"]) {
  dinle(alan, "keydown", (e) => {
    if (e.key === " " && e.target.matches?.("button")) e.stopPropagation();
  }, "arayuz");
}
dinle("#sag-kapat", "click", () => {
  sagSutun(false, true);
  $("#sag-dugme").focus();
}, "arayuz");
dinle(window, "keydown", (e) => {
  if (!e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.key.toLowerCase() !== "b" ||
      e.isComposing || e.target.closest?.("input, textarea, select, [contenteditable]") ||
      bilesenAcik() || document.querySelector("dialog[open]") ||
      (typeof kisayolOzel !== "undefined" && Object.hasOwn(kisayolOzel, "panel"))) return; // özel tuş varken eski tuş ölü
  e.preventDefault();
  if (e.repeat || $("#masa").classList.contains("odak")) return; // odakta sağ sütun görünmez: durumu değiştirme
  const panelde = $("#sag").contains(document.activeElement);
  sagSutun(!sagSutunAcik(), true);
  if (panelde) $("#sag-dugme").focus();
}, "arayuz");
olay.dinle("sagPanel", sagOlayNoktasiYaz, "arayuz");
olay.dinle("sagYuva", sagOlayNoktasiYaz, "arayuz");
const sagListeIzleyici = new MutationObserver(guvenli("arayuz", (kayitlar) => {
  for (const { target } of kayitlar) {
    const bos = target.firstElementChild;
    if (bos?.classList.contains("bos")) {
      bos.textContent = target === sagOlayListesi ? "Henüz olay yok." : "Henüz kapanan işlem yok.";
    }
  }
  sagOlayNoktasiYaz();
}));
sagListeIzleyici.observe(sagOlayListesi, { childList: true });
sagListeIzleyici.observe($("#islem-liste"), { childList: true });
simgeSeritYaz();

// Sol kenar sağa gittikçe panel daralır.
const sagBoyut = $("#sag-boyut");
const sagYanDugme = $("#panel-yan");
function sagYanYaz() {
  const sol = ayar.panelYan === "sol";
  $("#masa").classList.toggle("panel-sol", sol);
  const ad = sol ? "Sol panel" : "Sağ panel";
  $("#sag").setAttribute("aria-label", ad);
  $("#sag-sekmeler").setAttribute("aria-label", ad + " bölümleri");
  sagBoyut.setAttribute("aria-label", ad + " genişliği");
  $("#sag-kapat").setAttribute("aria-label", ad + "i kapat");
  const dugme = $("#sag-dugme");
  const eylem = dugme.getAttribute("aria-expanded") === "true" ? " kapat" : " aç";
  dugme.dataset.ipucu = ad + "i" + eylem;
  sagOlayNoktasiYaz();
  if (sagYanDugme) {
    const metin = sol ? "Paneli sağa taşı" : "Paneli sola taşı";
    sagYanDugme.setAttribute("aria-label", metin);
    sagYanDugme.dataset.ipucu = metin;
  }
}
if (sagYanDugme) {
  sagYanDugme.hidden = false;
  dinle(sagYanDugme, "click", () => {
    ayar.panelYan = ayar.panelYan === "sol" ? "sag" : "sol";
    ayarKaydet();
    sagYanYaz();
  }, "arayuz");
  olay.dinle("sagPanel", sagYanYaz, "arayuz");
  olay.dinle("sagYuva", sagYanYaz, "arayuz");
  sagYanYaz();
}
const sagGenislikYonu = () => ayar.panelYan === "sol" ? 1 : -1;
const SAG_GENISLIK = { varsayilan: 280, enAz: 240, enCok: 480, adim: 16 };
let sagGenislik = SAG_GENISLIK.varsayilan;
let sagSurukleme = null;
function sagGenislikYaz(deger, kaydet = false) {
  const genislik = Math.min(SAG_GENISLIK.enCok, Math.max(SAG_GENISLIK.enAz, Math.round(deger)));
  if (genislik !== sagGenislik) {
    sagGenislik = genislik;
    $("#masa").style.setProperty("--m-sag-g", genislik + "px");
    sagBoyut.setAttribute("aria-valuenow", String(genislik));
  }
  if (kaydet && ayar.sagGenislik !== genislik) { ayar.sagGenislik = genislik; ayarKaydet(); }
}
if (Number.isFinite(ayar.sagGenislik) && ayar.sagGenislik >= SAG_GENISLIK.enAz && ayar.sagGenislik <= SAG_GENISLIK.enCok) {
  sagGenislikYaz(ayar.sagGenislik);
}
dinle(sagBoyut, "pointerdown", (e) => {
  if (e.button !== 0 || sagSurukleme) return;
  sagBoyut.setPointerCapture(e.pointerId);
  sagSurukleme = { id: e.pointerId, x: e.clientX, genislik: sagGenislik, yon: sagGenislikYonu() };
}, "arayuz");
dinle(sagBoyut, "pointermove", (e) => {
  if (sagSurukleme?.id !== e.pointerId) return;
  sagGenislikYaz(sagSurukleme.genislik + (e.clientX - sagSurukleme.x) * sagSurukleme.yon);
}, "arayuz");
dinle(sagBoyut, "lostpointercapture", (e) => {
  if (sagSurukleme?.id !== e.pointerId) return;
  if (sagGenislik !== sagSurukleme.genislik) sagGenislikYaz(sagGenislik, true);
  sagSurukleme = null;
}, "arayuz");
dinle(sagBoyut, "dblclick", () => sagGenislikYaz(SAG_GENISLIK.varsayilan, true), "arayuz");
dinle(sagBoyut, "keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  e.preventDefault();
  e.stopPropagation();
  sagGenislikYaz(sagGenislik + (e.key === "ArrowRight" ? 1 : -1) * sagGenislikYonu() * SAG_GENISLIK.adim, true);
}, "arayuz");

function arayuzZdKur() {
  const menu = $("#zd-menu"), dugme = $("#zd-menu-dugme"), grup = $("#zd-secici");
  if (!menu || !dugme || !grup) return;
  const radyolar = [...grup.querySelectorAll("input")];
  const favoriler = new Set(Array.isArray(ayar.zdFavori)
    ? ayar.zdFavori.filter((z) => Object.hasOwn(ZD, z)) : []);
  const satirlar = radyolar.map((radyo) => {
    const z = radyo.value;
    const satir = document.createElement("div");
    satir.className = "zd-menu-satir";
    satir.innerHTML = `<button type="button" class="d zd-menu-sec" data-zd="${z}">${z}</button>
      <button type="button" class="d kare zd-yildiz" data-zd-favori="${z}"></button>`;
    const [sec, yildiz] = satir.children;
    dinle(sec, "click", (e) => {
      menu.hidePopover();
      radyo.click();
      if (e.detail > 0) document.activeElement?.blur();
      else dugme.focus();
    }, "arayuz");
    dinle(yildiz, "click", () => {
      if (!favoriler.delete(z)) favoriler.add(z);
      if (favoriler.size > 0) ayar.zdFavori = radyolar.map((r) => r.value).filter((ad) => favoriler.has(ad));
      else delete ayar.zdFavori;
      ayarKaydet();
      yaz();
    }, "arayuz");
    menu.append(satir);
    return { radyo, sec, yildiz };
  });
  function yaz() {
    for (const { radyo, sec, yildiz } of satirlar) {
      const z = radyo.value, favori = favoriler.has(z);
      radyo.hidden = favoriler.size > 0 && !favori;
      sec.setAttribute("aria-pressed", String(z === durum.zd));
      yildiz.textContent = favori ? "★" : "☆";
      yildiz.setAttribute("aria-pressed", String(favori));
      yildiz.setAttribute("aria-label", z + (favori ? " favorilerden çıkar" : " favorilere ekle"));
    }
    // Seçili dilim çubukta görünmüyorsa (favori değil ya da sığmadı) adı düğmede yazar.
    const secili = radyolar.find((r) => r.value === durum.zd);
    const gorunmez = !secili || secili.hidden || secili.offsetTop >= grup.offsetTop + grup.clientHeight;
    dugme.textContent = gorunmez ? durum.zd + " ▾" : "⋯";
  }
  dugme.hidden = false;
  olay.dinle("kurulum", yaz, "arayuz");
  dinle(window, "resize", yaz, "arayuz");
  dinle(menu, "keydown", (e) => e.stopPropagation(), "arayuz");
  dinle(dugme, "keydown", (e) => { if (e.key === " ") e.stopPropagation(); }, "arayuz");
  yaz();
}
arayuzZdKur();

modulHazir("arayuz");
