"use strict";

const KISAYOL_MODUL = "kisayol";
const KISAYOL_ISLEVLER = [
  ["bitir", "Köşe köşe çizimi bitir", "Enter"],
  ["kopyala", "Çizimi kopyala", "Ctrl+C"],
  ["yapistir", "Çizimi yapıştır", "Ctrl+V"],
  ["cogalt", "Seçili çizimi çoğalt", "Ctrl+D"],
  ["sil", "Seçili çizimi sil / son köşeyi geri al", "Delete", ["Backspace"]],
  ["geri", "Çizimde geri al", "Ctrl+Z", ["Meta+Z"]],
  ["ileri", "Çizimde ileri al", "Ctrl+Y", ["Ctrl+Shift+Z", "Meta+Y", "Meta+Shift+Z"]],
  ["gizle", "Çizimleri gizle / göster", "Ctrl+Alt+H"],
  ["panel", "Sağ paneli aç / kapat", "Ctrl+B"],
];
const KISAYOL_SABIT = [
  ["Esc", "İmleç / vazgeç"], ["R", "Replay başlangıcını seç"], ["Shift+F", "Odak kipi"], ["→", "Sonraki mum"],
  ["←", "Bir mum geri"], ["Boşluk", "Oynat / durdur"], ["+ / −", "Oynatma hızı"],
  ["Ctrl+sürükle", "Çizimi kopyalayarak taşı"], ["Shift", "Çizimi açıya oturt"],
];
let kisayolOzel = Object.create(null);

function kisayolTanimlari() {
  return [
    ...aracSirasi().map((t) => ["arac-" + t.kimlik, aracGorunenAdi(t), t.tus || ""]),
    ["arac-silgi", "Silgi", ""],
    ...KISAYOL_ISLEVLER,
  ];
}
function kisayolOzelVarMi() {
  for (const _ in kisayolOzel) return true;
  return false;
}
const kisayolTusu = (id, ilk = "") => kisayolOzel[id] ?? ilk;
let kisayolOnbellekOlay = null, kisayolOnbellekTus = "";
function kisayolOlayTusu(e) {
  if (e === kisayolOnbellekOlay) return kisayolOnbellekTus; // aynı olay için tek hesap
  kisayolOnbellekOlay = e;
  return (kisayolOnbellekTus = kisayolOlayTusuHesapla(e));
}
function kisayolOlayTusuHesapla(e) {
  let tus = /^[a-zçğıöşü\d]$/iu.test(e.key) ? e.key.toUpperCase() : e.key;
  if (e.ctrlKey && e.altKey && !e.getModifierState?.("AltGraph") && !/^[a-zçğıöşü\d]$/iu.test(e.key)) {
    const kod = /^Key([A-Z])$/.exec(e.code)?.[1];
    if (kod) tus = kod;
  }
  return [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.metaKey && "Meta", e.shiftKey && "Shift", tus].filter(Boolean).join("+");
}

function kisayolEslesir(e, id, ilk, ek = []) {
  if (e.isComposing || e.getModifierState?.("AltGraph")) return false;
  const tus = kisayolOlayTusu(e);
  return tus === kisayolTusu(id, ilk) || (!Object.hasOwn(kisayolOzel, id) && ek.includes(tus));
}

function kisayolAtanabilir(tus, id) {
  const islev = KISAYOL_ISLEVLER.find(([ad]) => ad === id);
  if (islev?.[2] === tus) return true;
  // Tek harf/rakam, Shift ve Ctrl+Alt atanabilir. Tarayıcı ve işletim sistemi tuşları ayrılmıştır.
  return /^(?:Ctrl\+Alt\+|Shift\+)?[A-ZÇĞİÖŞÜ0-9]$/.test(tus) && !["R", "Shift+R", "Shift+F"].includes(tus);
}

function kisayolPanelDugmesiYaz() {
  const panelDugme = $("#sag-dugme");
  if (!panelDugme) return;
  const tus = kisayolTusu("panel", "Ctrl+B");
  panelDugme.dataset.tus = tus;
  panelDugme.setAttribute("aria-keyshortcuts", typeof cubukAriaTusu === "function" ? cubukAriaTusu(tus) : tus.replace(/^Ctrl\+/, "Control+"));
}

function kisayolOku() {
  const kayit = stilNesnesi(ayar.kisayol), tanimlar = kisayolTanimlari();
  kisayolOzel = Object.create(null);
  for (const [id, , ilk] of tanimlar) {
    const tus = kayit?.[id];
    if (typeof tus === "string" && tus !== ilk && kisayolAtanabilir(tus, id)) kisayolOzel[id] = tus;
  }
  // Çakışmalı kayıtları ayıkla. Fabrika değerine dönüş, başka bir eşlemeyi etkileyebilir.
  let ayiklandi;
  do {
    ayiklandi = false;
    for (const [id, , ilk] of tanimlar) {
      if (!Object.hasOwn(kisayolOzel, id)) continue;
      const tus = kisayolTusu(id, ilk);
      if (tanimlar.some(([diger, , dIlk, ek]) => id !== diger &&
        (kisayolTusu(diger, dIlk) === tus || (!Object.hasOwn(kisayolOzel, diger) && ek?.includes(tus))))) {
        delete kisayolOzel[id];
        ayiklandi = true;
      }
    }
  } while (ayiklandi);
  kisayolPanelDugmesiYaz();
}

function kisayolYaz() {
  if (Object.keys(kisayolOzel).length) ayar.kisayol = { ...kisayolOzel }; else delete ayar.kisayol;
  ayarKaydet();
  aracCubugu();
  kisayolListesi();
  kisayolPanelDugmesiYaz();
}

function kisayolAyarAc() {
  const yardim = $("#yardim");
  const dugme = document.querySelector("[popovertarget='yardim']");
  yardim.hidePopover();
  dugme?.focus();
  const form = blOge("div", "kisayol-ayar-form");
  const durum = blOge("p", "bl-not kisayol-ayar-durum", { role: "status" });
  const alanlar = new Map();
  const tanimlar = kisayolTanimlari();
  const guncelle = () => {
    for (const [id, , ilk] of tanimlar) {
      const [girdi, sifirla] = alanlar.get(id);
      girdi.value = kisayolTusu(id, ilk);
      sifirla.disabled = !Object.hasOwn(kisayolOzel, id);
    }
  };
  const ata = (id, tus, ilk) => {
    const cakisan = tus && tanimlar.find(([diger, , k, ek]) => diger !== id &&
      (kisayolTusu(diger, k) === tus || (!Object.hasOwn(kisayolOzel, diger) && ek?.includes(tus))));
    if (cakisan) { durum.textContent = `${tus} zaten “${cakisan[1]}” için kullanılıyor.`; return; }
    if (tus === ilk) delete kisayolOzel[id]; else kisayolOzel[id] = tus;
    kisayolYaz();
    guncelle();
    durum.textContent = tus ? `Kısayol kaydedildi. ${tus}` : "Varsayılan kısayola dönüldü.";
  };
  form.append(blOge("p", "bl-not", { yazi: "Bir kısayol alanına odaklan ve kullanmak istediğin tuşa bas." }), durum);
  const satir = (ad, ...icerik) => blOge("div", "bl-satir kisayol-ayar-satir", null, [
    blOge("span", "bl-etiket", { yazi: ad }), ...icerik,
  ]);
  form.append(blOge("h3", "bl-bolum", { yazi: "Sabit kısayollar" }));
  for (const [tus, ad] of KISAYOL_SABIT) form.append(satir(ad, blOge("kbd", null, { yazi: tus }), blOge("span", "bl-not", { yazi: "Sabit" })));
  for (const [id, ad, ilk] of tanimlar) {
    if (id === "arac-" + aracSirasi()[0]?.kimlik) form.append(blOge("h3", "bl-bolum", { yazi: "Araçlar" }));
    if (id === "bitir") form.append(blOge("h3", "bl-bolum", { yazi: "İşlevler" }));
    const girdi = blOge("input", "bl-girdi", {
      type: "text", readonly: true, placeholder: "Atanmamış", "aria-label": ad + " kısayolu", "data-kisayol-duzenle": id,
    });
    dinle(girdi, "keydown", (e) => {
      if (e.isComposing || ["Tab", "Escape", "Control", "Alt", "Shift", "Meta", "AltGraph"].includes(e.key)) return;
      e.preventDefault();
      if (e.repeat) return;
      const tus = kisayolOlayTusu(e);
      if (!kisayolAtanabilir(tus, id) || e.getModifierState?.("AltGraph")) {
        durum.textContent = "Bu tuş birleşimi tarayıcıya, sisteme veya sabit bir işleve ayrılmış.";
        return;
      }
      ata(id, tus, ilk);
    }, KISAYOL_MODUL);
    const sifirla = yaziDugme({ yazi: "Sıfırla", baslik: ad + " kısayolunu sıfırla", tikla: () => {
      ata(id, ilk, ilk);
      girdi.focus();
    } });
    sifirla.dataset.kisayolSifirla = id;
    alanlar.set(id, [girdi, sifirla]);
    form.append(satir(ad, girdi, sifirla));
  }
  guncelle();
  const hepsi = yaziDugme({ yazi: "Tümünü sıfırla", tikla() {
    kisayolOzel = Object.create(null);
    kisayolYaz();
    guncelle();
    durum.textContent = "Tüm kısayollar varsayılana döndü.";
  } });
  hepsi.id = "kisayol-hepsini-sifirla";
  let p;
  p = pencere.ac({ baslik: "Kısayol ayarları", genislik: 480, icerik: form, altSol: hepsi,
    altSag: yaziDugme({ yazi: "Tamam", birincil: true, tikla: () => p.kapat() }) });
}

// Panel ve geçmiş kendi modüllerinde varsayılan dinleyicilerini korur. Özel bir eşleme varsa burada devral.
dinle(window, "keydown", (e) => {
  if (!kisayolOzelVarMi()) return; // özel kısayol yokken eski hızlı çıkış
  if (e.defaultPrevented || e.isComposing || e.target.closest?.("input, textarea, select, [contenteditable]") ||
      bilesenAcik() || document.querySelector("dialog[open], [popover]:popover-open")) return;
  const tus = kisayolOlayTusu(e);
  for (const [id, , ilk, ek = []] of KISAYOL_ISLEVLER.slice(-4).filter(([ad]) => ad !== "gizle")) {
    if (!Object.hasOwn(kisayolOzel, id) || (id !== "panel" && (cizim.yapim || cizim.surukle))) continue;
    if (kisayolEslesir(e, id, ilk, ek)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (id === "panel") { if (!e.repeat) (!$("#masa")?.classList.contains("odak") && $("#sag-dugme")?.click()); }
      else if (typeof cizimGecmisi !== "undefined") cizimGecmisi.uygula(id);
      return;
    }
    if (tus === ilk || ek.includes(tus)) { e.stopImmediatePropagation(); return; }
  }
}, KISAYOL_MODUL, true);

if (typeof aracSirasi === "function" && typeof blOge === "function") {
  const dugme = yaziDugme({ yazi: "Kısayol ayarları", tikla: kisayolAyarAc });
  dugme.id = "kisayol-ayar-ac";
  $("#kisayollar").after(dugme);
  olay.dinle("turler", () => { kisayolOku(); aracCubugu(); kisayolListesi(); }, KISAYOL_MODUL);
  kisayolOku();
  aracCubugu();
  kisayolListesi();
}

modulHazir("kisayol");
