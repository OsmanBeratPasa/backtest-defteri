"use strict";

// Arayüzün ortak parçaları: kısayol kapısı, açılır menülerde Esc, ipucu. js/replay.js'ten sonra yüklenir.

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

modulHazir("arayuz");
