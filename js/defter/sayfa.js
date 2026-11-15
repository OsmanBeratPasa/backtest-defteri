"use strict";

// Defter sayfası: durum, depoya yazma, özet şeridi, uyarı satırları, sekmeler, içe/dışa aktarma ve başlatma.
// Parçalar (her biri kendi dosyasında, df… ön ekiyle):
//   js/defter/veri.js         depo okuma (salt okunur kip, okunamayan kayıtlar)
//   js/defter/hesap.js        saf hesap: doğrulama, süzgeç, istatistik, dağılım, biçim
//   js/defter/aktar.js        saf: JSON yedeği, içe aktarma planı, CSV
//   js/defter/suzgec.js       sol süzgeç sütunu
//   js/defter/tablo.js        İşlemler sekmesi: tablo, sıralama, klavye, çoklu seçim
//   js/defter/grafik.js       Çözümleme sekmesi: tuval grafikleri, ısı tablosu
//   js/defter/stratejiler.js  Stratejiler sekmesi: karşılaştırma tablosu
//   js/defter/panel.js        sağ ayrıntı paneli: işlem, düzenleme formu, toplu işlem, strateji, içe aktarma, okunamayanlar
// Bir parça hata verirse yalnızca o parça çizilmez (dfGuvenli), sayfanın geri kalanı çalışır.

const df = {
  depo: { durum: "bos", ham: { stratejiler: [], islemler: [] }, metin: null },
  islemler: [],          // geçerli normal kayıtlar (hesap.js dfNormal), kronolojik
  bozuk: [],             // okunamayan ham kayıtlar { sira, hata, ham }
  stratejiler: [],       // depodaki strateji nesneleri (ham)
  varOlan: new Set(),    // strateji kimlikleri
  suzgec: dfBosSuzgec(),
  suzulmus: [],          // süzgece uyan, kronolojik
  ozet: null,
  sekme: "islemler",
  siralama: { alan: "tarih", yon: -1 },
  secim: new Set(),      // işaretli işlem kimlikleri (toplu işlem)
  imlec: null,           // tablodaki etkin satır
  panel: null,           // { tur: "islem" | "form" | "toplu" | "strateji" | "aktar" | "bozuk", … }
  ayar: dfAyarOku(),
  kirli: new Set(["islemler", "stratejiler", "cozumleme"]),
};
const DF_YEDEK_GUN = 7;
const DF_GUN_MS = 86400000;

// ─── Hata yalıtımı ───────────────────────────────────────────────────────────
function dfGuvenli(ad, f, yedek) {
  try { return f(); } catch (e) {
    console.error(`Defter · ${ad}:`, e);
    try { bildir(`"${ad}" çizilemedi; sayfanın geri kalanı çalışıyor.`, "warning"); } catch { /* bildirim de yoksa sessiz */ }
    return yedek;
  }
}

// ─── Veri ────────────────────────────────────────────────────────────────────
function dfYukle() {
  df.depo = dfDepoOku();
  const c = dfDefterCoz(df.depo.ham, dfCizimZamanlari(dfCizimDeposu()));
  c.islemler.sort(dfKronolojik);
  df.islemler = c.islemler;
  df.bozuk = c.bozuk;
  df.stratejiler = c.stratejiler;
  df.varOlan = new Set(c.stratejiler.map((s) => String(s.id)));
  // Artık olmayan işlem seçimde/imleçte kalmasın.
  const idler = new Set(df.islemler.map((i) => i.id));
  for (const id of df.secim) if (!idler.has(id)) df.secim.delete(id);
  if (df.imlec && !idler.has(df.imlec)) df.imlec = null;
  // Silinen stratejinin süzgeci kalksın.
  for (const id of df.suzgec.strateji) if (id !== "yok" && !df.varOlan.has(id)) df.suzgec.strateji.delete(id);
}

const dfStrateji = (id) => df.stratejiler.find((s) => String(s.id) === String(id)) || null;
function dfStratejiAdi(i) {
  const s = i.stratejiId ? dfStrateji(i.stratejiId) : null;
  return s ? s.ad : i.stratejiId ? "silinmiş strateji" : "Stratejisiz";
}
const dfIslem = (id) => df.islemler.find((i) => i.id === id) || null;
const dfSaltOkunur = () => df.depo.durum === "bozuk";

// Depodaki defterde değişiklik: depo TAZE okunur (replay arada işlem yazmış olabilir), f ham defteri değiştirir
// (false dönerse vazgeçilir), yazılır, sayfa yenilenir. Salt okunur kipte hiçbir şey yazılmaz.
function dfDegistir(f) {
  const taze = dfDepoOku();
  if (df.depo.durum === "bozuk" || taze.durum === "bozuk") {
    bildir("Depodaki defter okunamadığı için sayfa salt okunur; değişiklik yazılmadı.", "error");
    return false;
  }
  if (f(taze.ham) === false) return false;
  if (!depoYaz(taze.ham)) return false;
  dfYenile(true);
  return true;
}
// Ham dizide, ekranda gösterilen (ilk geçerli) kaydın sırası.
function dfHamSira(ham, id) {
  return ham.islemler.findIndex((k) => k && String(k.id) === id && !dfNormal(k, null).hata);
}

// ─── Yenileme ────────────────────────────────────────────────────────────────
// veriDegisti: depo yeniden okunur. Süzgeç ya da sıralama değişince yalnızca hesap ve görünüm yenilenir.
function dfYenile(veriDegisti = false) {
  if (veriDegisti) dfYukle();
  df.suzulmus = dfSuz(df.islemler, df.suzgec, df.varOlan);
  // Görünmeyen işlem toplu işlemde kalmasın.
  const gorunen = new Set(df.suzulmus.map((i) => i.id));
  for (const id of df.secim) if (!gorunen.has(id)) df.secim.delete(id);
  df.ozet = dfOzet(df.suzulmus, { sirali: true });
  df.kirli = new Set(["islemler", "stratejiler", "cozumleme"]);

  const bos = !df.islemler.length && !df.bozuk.length && !dfSaltOkunur();
  document.body.classList.toggle("df-bos-kip", bos);
  $("#bos-durum").hidden = !bos;
  dfGuvenli("uyarılar", dfUyarilarCiz);
  if (bos) { dfGuvenli("boş durum", dfBosCiz); dfGuvenli("panel", () => dfPanelYenile(veriDegisti)); return; }
  dfGuvenli("süzgeç", () => dfSuzgecCiz(veriDegisti));
  dfGuvenli("özet", dfOzetCiz);
  dfSekmeSayilari();
  dfSekmeCiz();
  dfGuvenli("panel", () => dfPanelYenile(veriDegisti));
}

function dfSekmeCiz() {
  const s = df.sekme;
  if (!df.kirli.has(s)) return;
  df.kirli.delete(s);
  if (s === "islemler") dfGuvenli("işlem tablosu", dfTabloCiz);
  else if (s === "stratejiler") dfGuvenli("stratejiler", dfStratejilerCiz);
  else dfGuvenli("çözümleme", dfCozumlemeCiz);
}

function dfSekmeSec(s, { odak = false, kaydet = true } = {}) {
  if (!["islemler", "stratejiler", "cozumleme"].includes(s)) s = "islemler";
  df.sekme = s;
  for (const b of document.querySelectorAll("[data-sekme]")) {
    const etkin = b.dataset.sekme === s;
    b.setAttribute("aria-selected", etkin ? "true" : "false");
    b.tabIndex = etkin ? 0 : -1;
    $(`#bolum-${b.dataset.sekme}`).hidden = !etkin;
    if (etkin && odak) b.focus();
  }
  if (kaydet && df.ayar.sekme !== s) { df.ayar.sekme = s; dfAyarYaz(df.ayar); }
  dfSekmeCiz();
}

function dfSekmeSayilari() {
  const n = df.suzulmus.length, toplam = df.islemler.length;
  $('[data-sayi="islemler"]').textContent = n === toplam ? String(n) : `${n}/${toplam}`;
  $('[data-sayi="stratejiler"]').textContent = String(df.stratejiler.filter((s) => !s.arsiv).length);
}

// ─── Özet şeridi ─────────────────────────────────────────────────────────────
function dfOzetCiz() {
  const o = df.ozet, n = o.n;
  const az = o.azOrnek ? `<span class="df-az" title="${ORNEKLEM_ESIGI} işlemin altında oranlar şanstan ayırt edilemez">az örnek</span>` : "";
  const r = (x, sinif = dfRSinif(x)) => `<span class="${sinif}">${fmtR(x)}</span>`;
  const hucre = (k, ad, deger, alt = "") =>
    `<div class="df-oz" data-oz="${k}"><div class="df-oz-ad">${ad}</div><div class="df-oz-deger">${deger}</div><div class="df-oz-alt">${alt}</div></div>`;
  $("#ozet").innerHTML =
    `<div class="df-oz df-oz-net" data-oz="net"><div class="df-oz-ad">Net R</div>
       <div class="df-oz-deger">${n ? r(o.netToplam) : "—"}</div>
       <div class="df-oz-alt">${n ? `brüt ${fmtR(o.brutToplam)}` : ""}</div>
       <canvas class="df-oz-egri" aria-hidden="true"></canvas></div>` +
    hucre("islem", "İşlem", n, n ? `${o.kazanan} kazanç, ${o.kaybeden} kayıp` : "") +
    hucre("kazanma", "Kazanma oranı", fmtYuzde(o.kazanma), az || (n ? "net R > 0" : "")) +
    hucre("ort", "Ort. kazanç / kayıp", n ? `${r(o.ortKazanc, "kar")}<span class="df-ayrac">/</span>${r(o.ortKayip, "zarar")}` : "—", n ? "kazançta / kayıpta" : "") +
    hucre("beklenti", "Beklenti", n ? r(o.beklenti) : "—", az || (n ? "işlem başına" : "")) +
    hucre("pf", "Profit factor", dfPfYaz(o.pf), az || (n ? "kazanç ÷ kayıp" : "")) +
    hucre("dusus", "En büyük düşüş", n ? r(-o.dusus, o.dusus > 0.004 ? "zarar" : "") : "—", n ? "zirveden, R" : "") +
    hucre("seri", "En uzun kayıp serisi", n ? o.enUzunKayip : "—", n ? "art arda işlem" : "");
  const tuval = $("#ozet .df-oz-egri");
  if (tuval && n > 1) dfMiniEgri(tuval, o.egri);
}

// ─── Uyarı satırları ─────────────────────────────────────────────────────────
function dfUyarilarCiz() {
  const satirlar = [];
  if (dfSaltOkunur()) {
    satirlar.push(`<div class="df-uyari df-uyari-ciddi"><span class="df-nokta"></span>
      <span>Depodaki defter kaydı okunamadı (JSON bozuk). Sayfa salt okunur: hiçbir değişiklik yazılmaz. Ham kaydı indirip sakla; bir yedeği içe aktararak defteri geri yükleyebilirsin.</span>
      <button type="button" class="dg dg-kucuk" data-eylem="ham-indir">Ham kaydı indir</button></div>`);
  }
  if (df.bozuk.length) {
    const sebepler = [...new Set(df.bozuk.map((b) => b.hata))].slice(0, 3).join(", ");
    satirlar.push(`<div class="df-uyari"><span class="df-nokta"></span>
      <span>${df.bozuk.length} kayıt okunamadı (${kacis(sebepler)}). Hesaba katılmadı; depoda olduğu gibi duruyor ve yedeğe giriyor.</span>
      <button type="button" class="dg dg-kucuk" data-eylem="bozuk-goster">Ayrıntı</button></div>`);
  }
  if (df.islemler.length && !dfSaltOkunur()) {
    const son = df.ayar.sonYedek;
    const gun = typeof son === "number" ? Math.floor((Date.now() - son) / DF_GUN_MS) : null;
    if (gun == null || gun >= DF_YEDEK_GUN) {
      const neden = gun == null ? "Bu tarayıcıda henüz yedek alınmadı." : `Son yedek ${gun} gün önce alındı.`;
      satirlar.push(`<div class="df-uyari" data-uyari="yedek"><span class="df-nokta"></span>
        <span>${neden} Defter yalnızca bu tarayıcının deposunda; site verisi silinirse gider.</span>
        <button type="button" class="dg dg-kucuk" data-eylem="yedekle">Dışa aktar</button></div>`);
    }
  }
  $("#uyarilar").innerHTML = satirlar.join("");
}

// ─── Boş durum ───────────────────────────────────────────────────────────────
function dfBosCiz() {
  $("#bos-durum").innerHTML = `
    <div class="df-bos-ic">
      <h1>Defter boş</h1>
      <p>Backtest işlemleri buraya Replay'den gelir. Replay'de geçmiş bir tarihten mum mum ilerle, Long ya da Short
         kutusuyla işlem aç; işlem stopa ya da hedefe değince kapanır ve kendiliğinden bu deftere yazılır.</p>
      <ol>
        <li>Replay'i aç, parite ve zaman dilimini seç.</li>
        <li><kbd>R</kbd> ile başlangıç mumunu seç, <kbd>→</kbd> ile ilerle.</li>
        <li><kbd>L</kbd> ya da <kbd>S</kbd> ile stopu koymak istediğin fiyata tıkla.</li>
      </ol>
      <div class="df-bos-eylem">
        <a class="dg dg-birincil" href="replay.html">Replay'i aç</a>
        <button type="button" class="dg" data-eylem="yeni-islem">Elle işlem ekle</button>
        <button type="button" class="dg" data-eylem="ice-aktar">Yedekten yükle</button>
      </div>
      <p class="df-bos-not">${df.stratejiler.length ? `Tanımlı stratejiler: ${df.stratejiler.map((s) => kacis(s.ad)).join(", ")}.` : "Henüz strateji yok; işlemleri karşılaştırmak için her kurulum ya da hipotez için bir strateji aç."}
        <button type="button" class="dg dg-kucuk" data-eylem="yeni-strateji">Yeni strateji</button></p>
    </div>`;
}

// ─── Dosya indirme / seçme ───────────────────────────────────────────────────
function dfIndir(dosyaAdi, icerik, tur) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([icerik], { type: tur }));
  a.download = dosyaAdi;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function dfDisaAktar() {
  if (dfSaltOkunur()) return dfHamIndir();
  const ham = dfDepoOku().ham;
  dfIndir(`backtest-defteri-${dfDosyaTarihi()}.json`, dfJsonYedek(ham), "application/json");
  df.ayar.sonYedek = Date.now();
  dfAyarYaz(df.ayar);
  dfGuvenli("uyarılar", dfUyarilarCiz);
  bildir(`${ham.islemler.length} işlem dışa aktarıldı.`);
}
function dfHamIndir() {
  dfIndir(`backtest-defteri-okunamayan-${dfDosyaTarihi()}.txt`, df.depo.metin ?? "", "text/plain");
  bildir("Okunamayan ham kayıt indirildi.", "info");
}
function dfCsvIndir() {
  const liste = dfTabloSirali();
  dfIndir(`backtest-defteri-${dfDosyaTarihi()}.csv`, dfCsv(liste, dfStratejiAdi), "text/csv;charset=utf-8");
  bildir(`${liste.length} işlem CSV olarak indirildi.`);
}

async function dfDosyaSecildi(e) {
  const dosya = e.target.files[0];
  e.target.value = "";
  if (!dosya) return;
  const sonuc = dfYedekCoz(await dosya.text());
  if (sonuc.hata) return bildir(`Dosya okunamadı: ${sonuc.hata}`, "error");
  dfPanelAc({ tur: "aktar", ad: dosya.name, dosya: sonuc, kip: "birlestir" });
}

// İçe aktarma panelinde onay: plan yeniden kurulur (depo taze), yazılır.
function dfIceAktarUygula(dosya, kip) {
  const taze = dfDepoOku();
  // Okunamayan depo yalnızca bilerek "değiştir" ile ve okunamayan ham kayıt indirildikten sonra üstüne yazılır.
  if (taze.durum === "bozuk" && kip !== "degistir") { bildir("Depo okunamıyor; yalnızca \"Değiştir\" ile yüklenebilir.", "error"); return false; }
  const plan = dfIcePlan(taze.ham, dosya, kip);
  if (!depoYaz(plan.sonuc)) return false;
  df.suzgec = dfBosSuzgec();
  df.secim.clear();
  dfYenile(true);
  bildir(kip === "degistir" ? `Yedek yüklendi: ${plan.yeniIslem} işlem, ${plan.yeniStrateji} strateji.` : `${plan.yeniIslem} işlem eklendi; ${plan.tekrarIslem} işlem zaten vardı.`);
  return true;
}

// ─── Başlatma ────────────────────────────────────────────────────────────────
function dfBaslat() {
  if (typeof df.ayar.siralama?.alan === "string") df.siralama = { alan: df.ayar.siralama.alan, yon: df.ayar.siralama.yon === 1 ? 1 : -1 };
  dfYukle();

  $("#disa-aktar").addEventListener("click", dfDisaAktar);
  $("#ice-aktar").addEventListener("change", (e) => dfDosyaSecildi(e));
  $("#islem-ekle").addEventListener("click", () => dfPanelAc({ tur: "form" }));
  for (const b of document.querySelectorAll("[data-sekme]")) b.addEventListener("click", () => dfSekmeSec(b.dataset.sekme));
  // Sekmelerde ← → (ARIA sekme düzeni).
  document.querySelector(".df-sekmeler").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const sira = ["islemler", "stratejiler", "cozumleme"], k = sira.indexOf(df.sekme);
    dfSekmeSec(sira[(k + (e.key === "ArrowRight" ? 1 : 2)) % 3], { odak: true });
  });
  // Sayfa genelindeki eylem düğmeleri (uyarılar, boş durum).
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-eylem]");
    if (!b) return;
    const ey = b.dataset.eylem;
    if (ey === "yedekle") dfDisaAktar();
    else if (ey === "ham-indir") dfHamIndir();
    else if (ey === "bozuk-goster") dfPanelAc({ tur: "bozuk" });
    else if (ey === "yeni-islem") dfPanelAc({ tur: "form" });
    else if (ey === "yeni-strateji") dfPanelAc({ tur: "strateji", id: null });
    else if (ey === "ice-aktar") $("#ice-aktar").click();
  });
  // Esc: açık paneli kapatır (yazı kutusunda değilken; formda Esc formu kapatmaz, yazılanı korur).
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !df.panel) return;
    if (e.target.closest?.("input, textarea, select") && df.panel.tur === "form") return;
    dfPanelKapat();
  });
  // Replay işlem yazınca (ya da başka bir defter sekmesi değiştirince) yeniden oku.
  window.addEventListener("storage", (e) => {
    if (e.key === DEPO_ANAHTARI || e.key === DF_CIZIM_ANAHTARI || e.key === null) dfYenile(true);
  });
  // Tema değişince tuvaller yeniden çizilir (renkler CSS değişkenlerinden okunur).
  new MutationObserver(() => {
    df.kirli.add("cozumleme"); df.kirli.add("stratejiler");
    dfGuvenli("özet", dfOzetCiz);
    dfSekmeCiz();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  df.sekme = ["islemler", "stratejiler", "cozumleme"].includes(df.ayar.sekme) ? df.ayar.sekme : "islemler";
  dfYenile(false);
  dfSekmeSec(df.sekme, { kaydet: false });
}
