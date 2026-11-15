"use strict";

// Defter: İşlemler sekmesi. Sanallaştırma yok: satırlar 64'lük parçalara bölünür ve ekran dışındaki parçaları
// tarayıcı çizmez (content-visibility: auto); 3 000 satırda da sıralama ve süzgeç akıcı kalır.
// Satır HTML'i normal kayıtta saklanır (veri değişince kayıtlar yeniden kurulduğu için kendiliğinden yenilenir);
// seçim ve imleç yalnızca sınıf değiştirir, tabloyu yeniden yazmaz.
//
// Klavye (tablo odaktayken): ↑ ↓ satır, PageUp/PageDown 15 satır, Home/End, Enter ayrıntı, Boşluk işaretle,
// Ctrl+A görünen hepsini işaretle. Fare: satıra tık ayrıntı; kutuya tık işaretle, Shift ile aralık.

const DF_PARCA = 64;
const DF_FIYAT = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 8 });
const dfFiyat = (x) => (x == null || !isFinite(x) ? "—" : DF_FIYAT.format(x));
const DF_NEDEN_AD = { stop: "Stop", hedef: "Hedef", elle: "Elle" };
const dfZdSira = (z) => { const k = ZAMAN_DILIMLERI_DF.indexOf(z); return k < 0 ? 99 : k; };

// a: alan, ad: başlık, sayi: sağa hizalı, deger: sıralama değeri (null en sona).
const DF_SUTUNLAR = [
  { a: "sec", ad: "" },
  { a: "tarih", ad: "Tarih", deger: (i) => i.tarih },
  { a: "parite", ad: "Parite", deger: (i) => i.parite },
  { a: "zd", ad: "Dilim", ipucu: "Zaman dilimi", deger: (i) => dfZdSira(i.zd) },
  { a: "yon", ad: "Yön", deger: (i) => i.yon },
  { a: "strateji", ad: "Strateji", deger: (i) => dfStratejiAdi(i).toLocaleLowerCase("tr") },
  { a: "giris", ad: "Giriş", sayi: true, deger: (i) => i.giris },
  { a: "stop", ad: "Stop", sayi: true, deger: (i) => i.stop },
  { a: "cikis", ad: "Çıkış", sayi: true, deger: (i) => i.cikis },
  { a: "neden", ad: "Neden", deger: (i) => i.neden },
  { a: "brut", ad: "Brüt R", sayi: true, deger: (i) => i.h.brut },
  { a: "net", ad: "Net R", sayi: true, deger: (i) => i.h.net },
  { a: "sure", ad: "Süre", sayi: true, deger: (i) => i.sure },
  { a: "not", ad: "Not", ipucu: "Notu olan işlem", deger: (i) => (i.notParca.kullanici ? 1 : 0) },
];
let dfSiraOnbellek = null;
let dfCapa = null; // Shift ile aralık seçiminin başı

function dfTabloSirali() {
  const { alan, yon } = df.siralama;
  if (dfSiraOnbellek && dfSiraOnbellek.kaynak === df.suzulmus && dfSiraOnbellek.alan === alan && dfSiraOnbellek.yon === yon) return dfSiraOnbellek.liste;
  const s = DF_SUTUNLAR.find((c) => c.a === alan && c.deger) || DF_SUTUNLAR[1];
  let liste;
  if (s.a === "tarih") liste = yon === 1 ? df.suzulmus.slice() : df.suzulmus.slice().reverse();
  else {
    const d = new Map(df.suzulmus.map((i) => [i, s.deger(i)]));
    const sira = new Map(df.suzulmus.map((i, k) => [i, k]));
    liste = df.suzulmus.slice().sort((a, b) => {
      const x = d.get(a), y = d.get(b);
      if (x == null && y == null) return sira.get(b) - sira.get(a);
      if (x == null) return 1;
      if (y == null) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * yon || sira.get(b) - sira.get(a); // eşitlikte yeni olan önce
    });
  }
  dfSiraOnbellek = { kaynak: df.suzulmus, alan, yon, liste };
  return liste;
}

function dfSatirHtml(i) {
  if (i._satir) return i._satir;
  const s = i.stratejiId ? dfStrateji(i.stratejiId) : null;
  const sAd = s ? `<span${s.arsiv ? ' class="df-sessiz"' : ""}>${kacis(s.ad)}</span>` : i.stratejiId ? '<span class="df-sessiz">silinmiş</span>' : '<span class="df-sessiz">—</span>';
  const not = i.notParca.kullanici;
  return (i._satir =
    `<div class="df-t-satir" role="row" data-id="${kacis(i.id)}">` +
    `<div role="cell" class="k-sec"><input type="checkbox" tabindex="-1" aria-label="İşaretle"></div>` +
    `<div role="cell" class="k-tarih">${dfTarihYaz(i.tarih)}</div>` +
    `<div role="cell" class="k-parite">${kacis(i.parite)}</div>` +
    `<div role="cell" class="k-zd">${kacis(i.zd || "—")}</div>` +
    `<div role="cell" class="k-yon ${i.yon}">${i.yon === "long" ? "Long" : "Short"}</div>` +
    `<div role="cell" class="k-strateji">${sAd}</div>` +
    `<div role="cell" class="k-giris s">${dfFiyat(i.giris)}</div>` +
    `<div role="cell" class="k-stop s">${dfFiyat(i.stop)}</div>` +
    `<div role="cell" class="k-cikis s">${dfFiyat(i.cikis)}</div>` +
    `<div role="cell" class="k-neden">${DF_NEDEN_AD[i.neden]}</div>` +
    `<div role="cell" class="k-brut s">${fmtR(i.h.brut)}</div>` +
    `<div role="cell" class="k-net s ${dfRSinif(i.h.net)}">${fmtR(i.h.net)}</div>` +
    `<div role="cell" class="k-sure s">${i.sure == null ? '<span class="df-sessiz">—</span>' : dfSureYaz(i.sure)}</div>` +
    `<div role="cell" class="k-not">${not ? `<span class="df-not-isaret" title="${kacis(not.length > 300 ? not.slice(0, 300) + "…" : not)}" aria-label="Notu var"></span>` : ""}</div>` +
    `</div>`);
}

function dfTabloCiz() {
  const kap = $("#bolum-islemler");
  const liste = dfTabloSirali();
  const { alan, yon } = df.siralama;
  const bas = DF_SUTUNLAR.map((c) => {
    if (c.a === "sec") return `<div role="columnheader" class="k-sec"><input type="checkbox" data-hepsi tabindex="-1" aria-label="Görünen bütün işlemleri işaretle"></div>`;
    const sirali = alan === c.a;
    return `<div role="columnheader" class="k-${c.a}${c.sayi ? " s" : ""}" aria-sort="${sirali ? (yon === 1 ? "ascending" : "descending") : "none"}">` +
      `<button type="button" data-sirala="${c.a}" ${c.ipucu ? `title="${c.ipucu}"` : ""}>${c.ad}<span class="df-ok" aria-hidden="true">${sirali ? (yon === 1 ? "↑" : "↓") : ""}</span></button></div>`;
  }).join("");
  let govde = "";
  if (!liste.length) {
    govde = `<div class="df-t-bos"><p>Bu süzgeçte işlem yok.</p><button type="button" class="dg" data-temizle-t>Süzgeci temizle</button></div>`;
  } else {
    const parcalar = [];
    for (let k = 0; k < liste.length; k += DF_PARCA) {
      let h = "";
      const son = Math.min(liste.length, k + DF_PARCA);
      for (let j = k; j < son; j++) h += dfSatirHtml(liste[j]);
      parcalar.push(`<div class="df-parca" role="rowgroup" style="contain-intrinsic-size:auto ${(son - k) * 28}px">${h}</div>`);
    }
    govde = parcalar.join("");
  }
  kap.innerHTML = `
    <div class="df-t-ust">
      <div class="df-t-bilgi" data-t-bilgi></div>
      <div class="df-t-sag">
        <span class="df-kisayol-ipucu"><kbd>↑</kbd><kbd>↓</kbd> gez · <kbd>Enter</kbd> ayrıntı · <kbd>Boşluk</kbd> işaretle</span>
        <button type="button" class="dg dg-kucuk" data-csv title="Süzgece uyan işlemleri tablodaki sırayla indirir">CSV indir</button>
      </div>
    </div>
    <div class="df-tablo" role="table" aria-label="İşlemler" aria-rowcount="${liste.length}" tabindex="0" data-tablo>
      <div class="df-t-bas" role="row">${bas}</div>
      ${govde}
    </div>`;
  if (!kap.dataset.dinliyor) dfTabloDinle(kap);
  dfTabloDurumYaz();
  const r = dfImlecSatiri();
  if (r) r.scrollIntoView({ block: "nearest" });
}

const dfSatir = (id) => (id == null ? null : $("#bolum-islemler")?.querySelector(`.df-t-satir[data-id="${CSS.escape(id)}"]`));
const dfImlecSatiri = () => dfSatir(df.imlec);

// Seçim, imleç ve araç satırı: tabloyu yeniden yazmadan.
function dfTabloDurumYaz() {
  const kap = $("#bolum-islemler");
  if (!kap.querySelector("[data-tablo]")) return;
  for (const r of kap.querySelectorAll(".df-t-satir.secili, .df-t-satir.imlec")) {
    if (!df.secim.has(r.dataset.id)) { r.classList.remove("secili"); r.firstChild.firstChild.checked = false; }
    if (r.dataset.id !== df.imlec) r.classList.remove("imlec");
  }
  for (const id of df.secim) {
    const r = dfSatir(id);
    if (r) { r.classList.add("secili"); r.firstChild.firstChild.checked = true; }
  }
  const im = dfImlecSatiri();
  if (im) im.classList.add("imlec");
  const n = df.suzulmus.length, k = df.secim.size;
  const hepsi = kap.querySelector("[data-hepsi]");
  if (hepsi) { hepsi.checked = n > 0 && k === n; hepsi.indeterminate = k > 0 && k < n; }
  const bilgi = kap.querySelector("[data-t-bilgi]");
  bilgi.innerHTML = k
    ? `<span class="df-t-secili">${k} işlem işaretli</span>
       <button type="button" class="dg dg-kucuk" data-toplu>Toplu işlem</button>
       <button type="button" class="dg dg-kucuk dg-sade" data-birak>İşaretleri kaldır</button>`
    : `<span>${n === df.islemler.length ? `${n} işlem` : `${n} işlem gösteriliyor, toplam ${df.islemler.length}`}</span>`;
}

function dfIsaretle(id, { aralik = false } = {}) {
  if (aralik && dfCapa != null && dfCapa !== id) {
    const liste = dfTabloSirali(), a = liste.findIndex((i) => i.id === dfCapa), b = liste.findIndex((i) => i.id === id);
    if (a >= 0 && b >= 0) {
      const ac = !df.secim.has(id);
      for (let k = Math.min(a, b); k <= Math.max(a, b); k++) ac ? df.secim.add(liste[k].id) : df.secim.delete(liste[k].id);
    }
  } else if (df.secim.has(id)) df.secim.delete(id);
  else df.secim.add(id);
  dfCapa = id;
  dfSecimDegisti();
}
function dfSecimDegisti() {
  dfTabloDurumYaz();
  if (df.secim.size) { if (!df.panel || df.panel.tur === "toplu" || df.panel.tur === "islem") dfPanelAc({ tur: "toplu" }); }
  else if (df.panel?.tur === "toplu") dfPanelKapat();
}

// İmleci taşı: hedef bir kimlik ya da sıradaki/önceki (delta). Panel işlem gösteriyorsa imleci izler.
function dfImlecTasi(hedef, { ac = false } = {}) {
  const liste = dfTabloSirali();
  if (!liste.length) return;
  let id = hedef;
  if (typeof hedef === "number") {
    const k = df.imlec == null ? -1 : liste.findIndex((i) => i.id === df.imlec);
    const yeni = k < 0 ? (hedef > 0 ? 0 : liste.length - 1) : Math.max(0, Math.min(liste.length - 1, k + hedef));
    id = liste[yeni].id;
  }
  df.imlec = id;
  dfTabloDurumYaz();
  dfImlecSatiri()?.scrollIntoView({ block: "nearest" });
  if (ac || df.panel?.tur === "islem") dfPanelAc({ tur: "islem", id });
}

function dfTabloDinle(kap) {
  kap.dataset.dinliyor = "1";
  kap.addEventListener("click", (e) => {
    const t = e.target;
    const sirala = t.closest("[data-sirala]");
    if (sirala) {
      const a = sirala.dataset.sirala;
      // İlk tık: tarih, sayılar ve R büyükten küçüğe; yazılar A→Z. İkinci tık ters çevirir.
      const ilk = ["parite", "zd", "yon", "strateji", "neden"].includes(a) ? 1 : -1;
      df.siralama = df.siralama.alan === a ? { alan: a, yon: -df.siralama.yon } : { alan: a, yon: ilk };
      df.ayar.siralama = df.siralama;
      dfAyarYaz(df.ayar);
      dfTabloCiz();
      kap.querySelector(`[data-sirala="${a}"]`)?.focus();
      return;
    }
    if (t.closest("[data-hepsi]")) {
      const hepsi = df.secim.size === df.suzulmus.length;
      df.secim = hepsi ? new Set() : new Set(df.suzulmus.map((i) => i.id));
      return dfSecimDegisti();
    }
    if (t.closest("[data-csv]")) return dfCsvIndir();
    if (t.closest("[data-toplu]")) return dfPanelAc({ tur: "toplu" });
    if (t.closest("[data-birak]")) { df.secim.clear(); return dfSecimDegisti(); }
    if (t.closest("[data-temizle-t]")) return dfSuzgecTemizle();
    const r = t.closest(".df-t-satir");
    if (!r) return;
    if (t.closest(".k-sec")) {
      if (t.tagName !== "INPUT") e.preventDefault();
      dfIsaretle(r.dataset.id, { aralik: e.shiftKey });
      return;
    }
    kap.querySelector("[data-tablo]").focus({ preventScroll: true });
    dfImlecTasi(r.dataset.id, { ac: true });
  });
  kap.addEventListener("keydown", (e) => {
    if (!e.target.closest("[data-tablo]") || e.target.closest("button, input")) return;
    const adim = { ArrowDown: 1, ArrowUp: -1, PageDown: 15, PageUp: -15 }[e.key];
    if (adim) { e.preventDefault(); return dfImlecTasi(adim); }
    if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const liste = dfTabloSirali();
      if (liste.length) dfImlecTasi(liste[e.key === "Home" ? 0 : liste.length - 1].id);
      return;
    }
    if (e.key === "Enter" && df.imlec) { e.preventDefault(); return dfImlecTasi(df.imlec, { ac: true }); }
    if (e.key === " " && df.imlec) { e.preventDefault(); return dfIsaretle(df.imlec, { aralik: e.shiftKey }); }
    if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A")) {
      e.preventDefault();
      df.secim = new Set(df.suzulmus.map((i) => i.id));
      dfSecimDegisti();
    }
  });
}
