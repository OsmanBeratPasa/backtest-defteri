"use strict";

// Arayüzün ortak parçaları: kısayol kapısı, açılır menülerde Esc, ipucu, sağ kenardaki simge şeridi. js/replay.js'ten sonra yüklenir.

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
  // Ölçmeden önce sol üste: önceki yerinde ekranın kenarına yakınsa kutu daralıp yanlış ölçülür (sağ kenardaki şerit).
  el.style.left = "0px";
  el.style.top = "0px";
  const r = hedef.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  const yanda = !!hedef.closest("#araclar"), solda = !yanda && !!hedef.closest("#simge-serit");
  // Alt şeritteki düğmelerin ipucu üstünde açılır (altında ekran biter); sağ kenardaki simge şeridininki solunda.
  const ustte = !yanda && !solda && !!hedef.closest("#serit");
  const x = yanda ? r.right + 8 : solda ? r.left - w - 8 : r.left + r.width / 2 - w / 2;
  const y = yanda || solda ? r.top + r.height / 2 - h / 2 : ustte ? r.top - h - 6 : r.bottom + 6;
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

// ─── Simge şeridi (sağ kenar, hep görünür) ───────────────────────────────────
// Emir, Oturum, Olaylar simgeleri (modüller kendi bölümlerinin simgesini ekleyebilir: Risk, js/risk-panel.js). Sütun
// kapalıyken simge sütunu açar ve o bölüme kaydırır; açıkken başka simge o bölüme kaydırır, seçili bölümün simgesi
// sütunu kapatır. Açılış ve kapanış js/replay.js sagSutun'la (tercih ayar.sagSutun'a yazılır). Sütun açılınca seçili
// bölüm Emir'dir (en üstteki); seçili bölüm gizlenirse (hidden) seçim Emir'e döner. En alttaki #sag-dugme'yi replay.js
// dinler. Ortak: simgeSeritSec(bolum), simgeSeritYaz().
const simgeSerit = { etkin: null, zamanlayici: 0 };
function simgeSeritYaz() {
  const acik = sagSutunAcik();
  if (!acik) simgeSerit.etkin = null;
  else if (!simgeSerit.etkin || document.getElementById(simgeSerit.etkin)?.hidden) simgeSerit.etkin = "emir";
  for (const d of document.querySelectorAll("#simge-serit [data-bolum]")) {
    d.setAttribute("aria-pressed", String(acik && d.dataset.bolum === simgeSerit.etkin));
  }
}
function simgeSeritSec(bolum) {
  if (sagSutunAcik() && simgeSerit.etkin === bolum) { sagSutun(false, true); simgeSeritYaz(); return; }
  if (!sagSutunAcik()) sagSutun(true, true);
  simgeSerit.etkin = bolum;
  simgeSeritYaz();
  const b = document.getElementById(bolum);
  if (!b) return;
  b.scrollIntoView({ block: "nearest" });
  // Nereye gelindiği görünsün: bölüm kısa bir an işaretlenir, sonra söner (css: .bolum.isaretli).
  for (const x of document.querySelectorAll("#sag .bolum.isaretli")) x.classList.remove("isaretli");
  b.classList.add("isaretli");
  clearTimeout(simgeSerit.zamanlayici);
  simgeSerit.zamanlayici = setTimeout(guvenli("arayuz", () => b.classList.remove("isaretli")), 180);
}
dinle("#simge-serit", "click", (e) => {
  const d = e.target.closest?.("[data-bolum]");
  if (d) simgeSeritSec(d.dataset.bolum);
}, "arayuz");
dinle("#sag-dugme", "click", simgeSeritYaz, "arayuz");
simgeSeritYaz();

modulHazir("arayuz");
