"use strict";

// Sol araç sütunu (kategoriler ve menüleri), araç kısayolları, yardımdaki kısayol listesi ve seçili çizimin ayarları
// (ikinci satır). Hepsi tür kaydından (cizim.turler) üretilir: yeni bir araç dosyası cizim.turEkle ile kaydolunca
// düğmesi (ya da kategorisinin menüsündeki satırı), kısayolu ve yardım satırı kendiliğinden gelir.
// js/cizim/fare.js'ten sonra yüklenir.

// ─── Araç çubuğu ─────────────────────────────────────────────────────────────
// Tur 45 (TradingView taramasından): araçlar kategorilere toplanır. Sütunda her kategori tek düğmedir ve o kategoride
// en son seçilen aracı gösterir (ayar.aracGrubu; yoksa menünün ilki). Düğmenin sağındaki ince ok kategorinin menüsünü
// açar: bölüm başlıklı liste, her satırda simge, ad ve kısayol. Araç hangi kategoriye ve bölüme girdiğini kendi
// tanımında söyler (kategori, bolum; js/cizim/cekirdek.js turEkle). Kategorisi olmayan araç sütunda tek başına
// düğmedir: Long/Short ("islem" grubu) ayraçtan sonra, renkli. Menüler tarayıcının popover'ıdır: dışarı tıklayınca
// ve Esc ile kapanır (js/arayuz.js), düğmeye CSS anchor ile bağlıdır.
// Araçların simgesi kendi tanımında (ikon); buradakiler çubuğun kendi düğmeleri.
const CUBUK_IKON = {
  imlec: '<path d="M5.5 3.5l9.5 6.3-4.2.9 2.5 4.8-1.8.9-2.5-4.8-3.5 2.6z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  silgi: '<path d="M8 16.5h8.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M3.9 11.9l7.4-7.4a1.5 1.5 0 012.1 0l2.9 2.9a1.5 1.5 0 010 2.1l-6.4 6.4a2 2 0 01-1.4.6H7.4a2 2 0 01-1.4-.6L3.9 14a1.5 1.5 0 010-2.1z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.2 8.6l5 5" stroke="currentColor" stroke-width="1.4"/>',
  nesne: '<path d="M7 5h9M7 10h9M7 15h9M4 5h.1M4 10h.1M4 15h.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  kopyala: '<rect x="7" y="7" width="9" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4 12V5.5C4 4.7 4.7 4 5.5 4H12" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  sira: '<path d="M4 7l6-3 6 3-6 3-6-3zm0 4 6 3 6-3m-12 4 6 3 6-3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  birak: '<path d="M5.5 5.5l9 9M14.5 5.5l-9 9" stroke="currentColor" stroke-width="1.5"/>',
  sil: '<path d="M5 6h10M8 6V4.5h4V6M6.5 6l.7 10h5.6l.7-10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  gizle: '<path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M4 16L16 4" stroke="currentColor" stroke-width="1.4"/>',
  kilit: '<rect x="5" y="9" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 9V6.5a3 3 0 016 0V9" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  // Çizim modunda kal: kalem ve küçük kilit
  kal: '<path d="M3.5 16.5l.8-3.3 8.4-8.4 2.5 2.5-8.4 8.4z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M10.9 6.6l2.5 2.5" stroke="currentColor" stroke-width="1.4"/><rect x="12.4" y="13.4" width="5.2" height="4.1" rx=".8" fill="currentColor"/><path d="M13.6 13.4v-1.2a1.4 1.4 0 012.8 0v1.2" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  ayar: '<path d="M8.9 4.5L9.2 2.7L10.8 2.7L11.1 4.5L13.1 5.3L14.6 4.3L15.7 5.4L14.7 6.9L15.5 8.9L17.3 9.2L17.3 10.8L15.5 11.1L14.7 13.1L15.7 14.6L14.6 15.7L13.1 14.7L11.1 15.5L10.8 17.3L9.2 17.3L8.9 15.5L6.9 14.7L5.4 15.7L4.3 14.6L5.3 13.1L4.5 11.1L2.7 10.8L2.7 9.2L4.5 8.9L5.3 6.9L4.3 5.4L5.4 4.3L6.9 5.3z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.2" fill="none" stroke="currentColor" stroke-width="1.3"/>',
};
const ikonSvg = (icerik) => `<svg viewBox="0 0 20 20" aria-hidden="true">${icerik}</svg>`;
// Kategori düğmesinin yanındaki menü oku
const ARAC_AC_IKON = '<svg viewBox="0 0 6 10" aria-hidden="true"><path d="M1.6 2.2L4.4 5 1.6 7.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Sütundaki kategoriler, yukarıdan aşağı. bolumler: menüdeki bölümlerin sırası ("" başlıksız bölüm); listede olmayan
// bir bölüm sona eklenir. ayrac: kategoriden sonra ince çizgi.
const ARAC_KATEGORILERI = [
  { kimlik: "imlecler", ad: "İmleçler", bolumler: [""], ayrac: true },
  { kimlik: "cizgiler", ad: "Çizgi araçları", bolumler: ["Çizgiler", "Kanallar", "Dirgenler", "Gann"] },
  { kimlik: "fibonacci", ad: "Fibonacci", bolumler: ["", "Barbarians", "Diğer"] },
  { kimlik: "desenler", ad: "Desenler", bolumler: ["Grafik desenleri", "Elliott dalgaları", "Döngüler"] },
  { kimlik: "olcum", ad: "Ölçüm ve hacim", bolumler: ["Ölçüm", "Hacim"] },
  { kimlik: "sekiller", ad: "Şekiller", bolumler: ["Şekiller", "Fırçalar", "Oklar"] },
  { kimlik: "notlar", ad: "Notlar", bolumler: [""] },
];
// İmleç ve silgi kayıtlı tür değildir (çizim oluşturmazlar; js/cizim/fare.js OZEL_ARACLAR): İmleçler kategorisi.
const IMLEC_ARACLARI = {
  imlec: { kimlik: "imlec", ad: "İmleç", tus: "Esc", ikon: CUBUK_IKON.imlec, kategori: "imlecler", sira: 0 },
  silgi: { kimlik: "silgi", ad: "Silgi", ipucuEk: "Tıkladığın çizimi siler · Esc: imlece dön", ikon: CUBUK_IKON.silgi, kategori: "imlecler", sira: 1 },
};
const aracTanimi = (ad) => IMLEC_ARACLARI[ad] || cizim.turler[ad] || null;
const aracGorunenAdi = (t) => t.aracAdi || t.ad || t.kimlik;
const kategoriBul = (kimlik) => ARAC_KATEGORILERI.find((k) => k.kimlik === kimlik) || null;
// Aracın sütundaki kategorisi; kategorisi yoksa (ya da bilinmeyen bir kategori yazdıysa) null: tek başına düğme.
const aracKategorisi = (ad) => kategoriBul(aracTanimi(ad)?.kategori);
const CUBUK_FAVORILER = { kimlik: "favoriler", ad: "Favoriler", bolumler: [""] };
const cubukFavoriAyar = () => stilNesnesi(ayar.aracFavori) || {};
function cubukFavoriler() {
  const liste = cubukFavoriAyar().araclar;
  return Array.isArray(liste) ? [...new Set(liste.filter((ad) =>
    typeof ad === "string" && Object.hasOwn(cizim.turler, ad) && cizim.turler[ad].grup === "cizim"))] : [];
}
const cubukTusu = (id, ilk) => typeof kisayolTusu === "function" ? kisayolTusu(id, ilk) : ilk;
const cubukAracTusu = (t) => cubukTusu("arac-" + t.kimlik, t.tus);
const cubukAriaTusu = (tus) => tus === "Esc" ? "Escape" : tus.replace(/^Ctrl\+/, "Control+");

// Kayıtlı türler araç çubuğundaki sırayla: önce "cizim" grubu, sonra "islem" grubu; grup içinde sira'ya göre.
function aracSirasi(grup) {
  return Object.values(cizim.turler)
    .filter((t) => (grup ? t.grup === grup : true))
    .sort((a, b) => (a.grup === b.grup ? 0 : a.grup === "islem" ? 1 : -1) || a.sira - b.sira);
}
// Kategorinin araçları menüdeki sırayla: önce bölüm (kategorinin bolumler sırası), bölüm içinde sira.
function kategoriAraclari(kat) {
  const bolumSirasi = (t) => { const i = kat.bolumler.indexOf(t.bolum || ""); return i < 0 ? kat.bolumler.length : i; };
  return [...Object.values(IMLEC_ARACLARI), ...Object.values(cizim.turler)]
    .filter((t) => t.kategori === kat.kimlik)
    .sort((a, b) => bolumSirasi(a) - bolumSirasi(b) || a.sira - b.sira);
}
// Kategorinin sütunda gösterdiği araç: en son seçilen (ayar.aracGrubu), yoksa menünün ilki.
function kategoriSecili(kat, liste = kategoriAraclari(kat)) {
  const ad = stilNesnesi(ayar.aracGrubu)?.[kat.kimlik];
  return liste.find((t) => t.kimlik === ad) || liste[0] || null;
}

// İpucu üzerine gelince düğmenin sağında, tuşuyla birlikte çıkar (js/arayuz.js "İpucu"). Tuşlar aracın Türkçe
// adından: Y(atay), P(olyline), K(utu), F(ibonacci), A (çapalı VWAP; "çapa"nın Ç'si Türkçe klavyede ayrı tuş,
// İngilizce düzende yok), L(ong), S(hort); Tur 45'te V (dikey) ve C (artı, İngilizce "cross").
function aracDugmesi(ad, ipucu, tus, ek, ikon) {
  return `<button type="button" class="arac" data-arac="${ad}" data-ipucu="${kacis(ipucu)}" ${tus ? `data-tus="${kacis(tus)}"` : ""} ${ek ? `data-ek="${kacis(ek)}"` : ""}
           aria-label="${kacis(ipucu)}" ${tus ? `aria-keyshortcuts="${kacis(cubukAriaTusu(tus))}"` : ""}>${ikonSvg(ikon)}</button>`;
}
const tanimDugmesi = (t) => aracDugmesi(t.kimlik, aracGorunenAdi(t), cubukAracTusu(t), t.ipucuEk, t.ikon || "");

// Menüdeki bir araç satırı: simge, ad, kısayol. Uzun açıklaması olan aracın ipucu menünün sağında çıkar.
function aracSatiri(t) {
  const ad = aracGorunenAdi(t), tus = cubukAracTusu(t);
  return `<button type="button" class="arac-satir" role="menuitemradio" aria-checked="false" data-arac="${t.kimlik}"` +
    (tus ? ` aria-keyshortcuts="${kacis(cubukAriaTusu(tus))}"` : "") +
    (t.ipucuEk ? ` data-ipucu="${kacis(ad)}" data-ek="${kacis(t.ipucuEk)}"` : "") + `>` +
    `${ikonSvg(t.ikon || "")}<span class="arac-satir-ad">${kacis(ad)}</span>` +
    (tus ? `<span class="arac-satir-tus" aria-hidden="true">${kacis(tus)}</span>` : "") + `</button>`;
}

// Bir kategori: sütundaki düğme (kategorinin seçili aracı), menüyü açan ok ve menü.
function kategoriHtml(kat) {
  const favoriler = cubukFavoriler();
  const liste = kat === CUBUK_FAVORILER ? favoriler.map(aracTanimi) : kategoriAraclari(kat);
  if (!liste.length) return "";
  const secili = kategoriSecili(kat, liste), menu = `arac-menu-${kat.kimlik}`;
  let bolum = null, satirlar = "";
  for (const t of liste) {
    const b = kat === CUBUK_FAVORILER ? "" : t.bolum || "";
    if (b !== bolum) {
      if (b) satirlar += `<div class="arac-menu-baslik" role="presentation">${kacis(b)}</div>`;
      bolum = b;
    }
    const yildiz = t.grup === "cizim" ? `<button type="button" class="cubuk-favori-yildiz" role="menuitemcheckbox"
      aria-checked="${favoriler.includes(t.kimlik)}" data-favori-arac="${t.kimlik}" aria-label="${kacis(aracGorunenAdi(t) + " favorisi")}">${ikonSvg(
        '<path d="m10 2.8 2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8L3 7.9l4.8-.7z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>'
      )}</button>` : "";
    satirlar += `<div class="cubuk-arac-satiri" role="presentation">${aracSatiri(t)}${yildiz}</div>`;
  }
  if (kat === CUBUK_FAVORILER || liste.some((t) => t.grup === "cizim")) {
    satirlar += `<button type="button" class="cubuk-favori-goster" data-favori-goster role="menuitemcheckbox"
      aria-checked="${cubukFavoriAyar().goster === true}" ${favoriler.length ? "" : "hidden"}>Favorileri sütunda göster</button>`;
  }
  return `<div class="arac-grup" data-grup="${kat.kimlik}" style="anchor-name:--${menu}">` + tanimDugmesi(secili) +
    `<button type="button" class="arac-ac" popovertarget="${menu}" data-grup-ac="${kat.kimlik}" aria-haspopup="menu" data-ipucu="${kacis(kat.ad)}"` +
    ` aria-label="${kacis(kat.ad)}">${ARAC_AC_IKON}</button>` +
    `<div class="arac-menu" id="${menu}" popover role="menu" aria-label="${kacis(kat.ad)}" style="position-anchor:--${menu}">${satirlar}</div>` +
    `</div>` + (kat.ayrac ? `<div class="arac-ayrac"></div>` : "");
}

function aracCubugu() {
  const kategorisiz = (t) => !kategoriBul(t.kategori);
  const cizimAraclari = aracSirasi("cizim").filter(kategorisiz), islemAraclari = aracSirasi("islem").filter(kategorisiz);
  const gizleTusu = cubukTusu("gizle", "Ctrl+Alt+H");
  const pasifler = new Map([...document.querySelectorAll("#araclar [data-arac][aria-disabled]")].map((el) => [el.dataset.arac, el.getAttribute("aria-disabled")]));
  $("#araclar").innerHTML =
    (cubukFavoriAyar().goster === true ? kategoriHtml(CUBUK_FAVORILER) : "") +
    ARAC_KATEGORILERI.map(kategoriHtml).join("") +
    cizimAraclari.map(tanimDugmesi).join("") +
    (islemAraclari.length ? `<div class="arac-ayrac"></div>` + islemAraclari.map(tanimDugmesi).join("") : "") +
    // Çizim modunda kal (Tur 45), gizle / kilitle (Tur 8) aç-kapa düğmeleri; "aktif" = açık.
    `<button type="button" class="arac arac-alt${cizimdeKalir() ? " aktif" : ""}" id="cizimde-kal" aria-pressed="${cizimdeKalir()}" data-ipucu="Çizim modunda kal"
       data-ek="Çizim bitince araç seçili kalır; Long/Short hariç" aria-label="Çizim modunda kal">${ikonSvg(CUBUK_IKON.kal)}</button>` +
    `<button type="button" class="arac${cizimlerGizli() ? " aktif" : ""}" id="cizim-gizle" aria-pressed="${cizimlerGizli()}" data-ipucu="Çizimleri gizle" data-tus="${kacis(gizleTusu)}"
       data-ek="Long/Short pozisyonları gizlenmez" aria-label="Çizimleri gizle" aria-keyshortcuts="${kacis(cubukAriaTusu(gizleTusu))}">${ikonSvg(CUBUK_IKON.gizle)}</button>` +
    `<button type="button" class="arac${cizimlerKilitli() ? " aktif" : ""}" id="cizim-kilit" aria-pressed="${cizimlerKilitli()}" data-ipucu="Çizimleri kilitle"
       data-ek="Taşınmaz ve silinmez; pozisyonlar etkilenmez" aria-label="Çizimleri kilitle">${ikonSvg(CUBUK_IKON.kilit)}</button>` +
    `<button type="button" class="arac" id="nesne-dugme" aria-haspopup="dialog" aria-expanded="false" data-ipucu="Nesne listesi" aria-label="Nesne listesi">${ikonSvg(CUBUK_IKON.nesne)}</button>` +
    `<button type="button" class="arac" id="hepsini-sil" data-ipucu="Bu paritedeki çizimleri sil"
       data-ek="Açık işlem silinmez" aria-label="Bu paritedeki çizimleri sil">${ikonSvg(CUBUK_IKON.sil)}</button>`;
  // Seçili aracın düğmesi ve menü satırı işaretlenir (araç değişmez).
  for (const [ad, deger] of pasifler) {
    for (const el of document.querySelectorAll(`#araclar [data-arac="${ad}"]`)) el.setAttribute("aria-disabled", deger);
  }
  aracDurumuYaz(cizim.arac);
  // Long/Short'un soluk hâli (replay kapalı ya da işlem var) pozisyon aracından gelir ("turler" olayında yeniden yazar).
}

// Seçili araç değişti (js/cizim/fare.js aracSec "arac" olayı): aracın kategorisi varsa sütundaki düğmesi o aracı
// gösterir ve bu seçim hatırlanır; sütunda ve menülerde seçili araç işaretlenir.
function aracDurumuYaz(ad) {
  const kat = aracKategorisi(ad), t = aracTanimi(ad);
  const grup = kat && t ? document.querySelector(`#araclar .arac-grup[data-grup="${kat.kimlik}"]`) : null;
  const dugme = grup?.querySelector(":scope > .arac");
  if (dugme && dugme.dataset.arac !== ad) {
    dugme.outerHTML = tanimDugmesi(t);
    ayarBolumu("aracGrubu")[kat.kimlik] = ad;
    ayarKaydet();
  }
  const favori = $("#araclar [data-grup='favoriler'] > .arac");
  if (favori && favori.dataset.arac !== ad && cubukFavoriler().includes(ad)) {
    favori.outerHTML = tanimDugmesi(t);
    ayarBolumu("aracGrubu").favoriler = ad;
    ayarKaydet();
  }
  document.querySelectorAll("#araclar [data-arac]").forEach((b) => {
    const s = b.dataset.arac === ad;
    b.classList.toggle("aktif", s);
    if (b.classList.contains("arac-satir")) b.setAttribute("aria-checked", String(s));
  });
}
olay.dinle("arac", aracDurumuYaz, "cubuk");

const aracMenuleriniKapat = () => document.querySelectorAll("#araclar .arac-menu:popover-open").forEach((m) => m.hidePopover());

// Araç düğmesine, menü satırına ya da kısayoluna basıldı: araç seçilir, açık araç menüsü kapanır. Türün seçilince
// yapacağı bir şey varsa (Long/Short'un ipucu bildirimi) o da çalışır.
function aracSecimi(ad) {
  aracMenuleriniKapat();
  aracSec(ad);
  const tur = cizim.turler[ad];
  if (typeof tur?.secilince === "function") guvenli(tur.kimlik, () => tur.secilince())();
}

// Araç düğmesine çift tık: aracın ayar penceresi varsa açılır (Fibonacci).
dinle("#araclar", "dblclick", (e) => {
  const ad = e.target.closest("[data-arac]")?.dataset.arac;
  const tur = ad && cizim.turler[ad];
  if (typeof tur?.ayarlar === "function") guvenli(ad, () => tur.ayarlar(null))();
}, "cubuk");

dinle("#araclar", "click", (e) => {
  const favori = e.target.closest("[data-favori-arac], [data-favori-goster]");
  if (favori) {
    const liste = cubukFavoriler(), ad = favori.dataset.favoriArac;
    const acik = cubukFavoriAyar().goster === true;
    if (ad) {
      if (liste.includes(ad)) liste.splice(liste.indexOf(ad), 1); else liste.push(ad);
    }
    const goster = liste.length > 0 && (ad ? acik : !acik);
    if (liste.length) ayar.aracFavori = { araclar: liste, goster }; else delete ayar.aracFavori;
    ayarKaydet();
    const eski = $("#araclar [data-grup='favoriler']");
    const favoriMenusuAcik = !!eski?.querySelector(":popover-open");
    eski?.remove();
    if (goster) $("#araclar").insertAdjacentHTML("afterbegin", kategoriHtml(CUBUK_FAVORILER));
    for (const yildiz of document.querySelectorAll("#araclar [data-favori-arac]")) {
      yildiz.setAttribute("aria-checked", String(liste.includes(yildiz.dataset.favoriArac)));
    }
    for (const dugme of document.querySelectorAll("#araclar [data-favori-goster]")) {
      dugme.hidden = !liste.length;
      dugme.setAttribute("aria-checked", String(goster));
    }
    aracDurumuYaz(cizim.arac);
    if (favoriMenusuAcik) {
      if (goster) $("#arac-menu-favoriler")?.showPopover();
      else $("#araclar [data-grup-ac='imlecler']")?.focus();
    } else if (favori.hidden) favori.closest(".arac-menu")?.querySelector(".arac-satir")?.focus();
    return;
  }
  const b = e.target.closest("[data-arac]");
  if (b) aracSecimi(b.dataset.arac);
  if (e.target.closest("#cizimde-kal")) cizimdeKalAyarla(!cizimdeKalir());
  if (e.target.closest("#cizim-gizle")) cizimGizle(!cizimlerGizli());
  if (e.target.closest("#cizim-kilit")) cizimKilitle(!cizimlerKilitli());
  if (e.target.closest("#hepsini-sil")) {
    // Açık işlem korunur; kapanmış pozisyon kutuları silinebilir (defterdeki kayıt yerinde kalır).
    // Kilitli "cizim" grubu silinmez: genel kilit açıkken hepsi, değilse kendi kilidi olanlar (cizimKilitliMi).
    // Kapanmış pozisyonun kendi kilitli alanı vardır ama "islem" grubundadır, silinebilir.
    const korunur = (c) => c.durum === "acik" || (cizimGrubuMu(c) && cizimKilitliMi(c));
    const silinecek = cizimler().filter((c) => !korunur(c));
    const kilitliKalan = cizimler().filter((c) => cizimGrubuMu(c) && cizimKilitliMi(c)).length;
    if (!silinecek.length) { if (kilitliKalan) bildir("Çizimler kilitli: önce kilidi aç.", "warning"); return; }
    const sekme = typeof sekmeAdi === "function" ? guvenli("sekme", sekmeAdi, "")() : "";
    if (!confirm(`${durum.parite}${sekme ? ` (${sekme} sekmesi)` : ""} üzerindeki ${silinecek.length} çizim silinsin mi?`)) return;
    cizimListesiYaz(cizimler().filter(korunur));
    cizim.secili = null;
    cizimKaydet();
    for (const c of silinecek) turCagir(c, "silinince");
    yenidenCiz();
  }
}, "cubuk");

// Menü klavyesi: açılınca odak seçili satıra (yoksa ilkine) gider; ↑/↓, Home/End satırlar arasında gezer, Enter ya da
// Boşluk seçer, Esc kapatır (js/arayuz.js). Popover'ın toggle olayı kabarmaz: yakalama evresinde dinlenir.
dinle("#araclar", "toggle", (e) => {
  if (!e.target.matches?.(".arac-menu") || e.newState !== "open") return;
  (e.target.querySelector(".arac-satir.aktif") || e.target.querySelector(".arac-satir"))?.focus({ preventScroll: true });
}, "cubuk", true);
dinle("#araclar", "keydown", (e) => {
  // Düğmedeki Boşluk/Enter düğmenindir: aynı tuş sayfanın kısayoluna da gitmesin (Boşluk = oynat).
  if ((e.key === " " || e.key === "Enter") && e.target.closest?.("button")) { e.stopPropagation(); return; }
  const menu = e.target.closest?.(".arac-menu");
  if (!menu || !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  const satirlar = [...menu.querySelectorAll(".arac-satir")];
  const i = satirlar.indexOf(e.target.closest(".cubuk-arac-satiri")?.querySelector(".arac-satir"));
  const j = e.key === "Home" ? 0 : e.key === "End" ? satirlar.length - 1 : (i + (e.key === "ArrowDown" ? 1 : -1) + satirlar.length) % satirlar.length;
  satirlar[j]?.focus();
}, "cubuk");

// ─── Araç kısayolları ────────────────────────────────────────────────────────
// Tek harfle araç seçilir (türün tus alanı). Araç, düğmesine (ya da menüdeki satırına) tıklanmış gibi seçilir:
// tıklamadaki bütün davranış (Long/Short'un ipucu bildirimi, kategorinin hatırlanması) aynen geçerli olsun diye.
// Yazı kutusunda, açık bir pencerede ve Ctrl/Alt/Cmd ile basılınca çalışmaz (kisayolaKapali, js/arayuz.js).
// Sürükleme sürerken de çalışmaz: araç değişince yarım sürükleme sahipsiz kalırdı.
dinle(document, "keydown", (e) => {
  if ((e.key.length !== 1 && !(e.ctrlKey && e.altKey)) || cizim.surukle || e.defaultPrevented || e.target.closest?.("input, select, textarea, [contenteditable]") ||
      document.querySelector("dialog[open]") || bilesenAcik()) return;
  const liste = Object.values(cizim.turler);
  const tur = typeof kisayolEslesir === "function"
    ? [...liste, IMLEC_ARACLARI.silgi].find((t) => kisayolEslesir(e, "arac-" + t.kimlik, t.tus || ""))
    : !kisayolaKapali(e) && liste.find((t) => t.tus?.toLowerCase() === e.key?.toLowerCase());
  if (!tur) return;
  e.preventDefault();
  $(`#araclar [data-arac="${tur.kimlik}"]`)?.click();
}, "cubuk");

// Ctrl+Alt+H: çizimleri gizle / göster. Tek harfli kısayolların aksine Ctrl+Alt ile çalışır (kisayolaKapali
// Ctrl/Alt'ı elediği için kendi denetimi: yazı kutusu, açık pencere ve bileşen yine engeller).
dinle(document, "keydown", (e) => {
  if (e.defaultPrevented || (e.key.length !== 1 && !(e.ctrlKey && e.altKey))) return;
  const eslesir = typeof kisayolEslesir === "function" ? kisayolEslesir(e, "gizle", "Ctrl+Alt+H") :
    e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey && e.code === "KeyH";
  if (!eslesir) return;
  if (e.target.closest?.("input, select, textarea, [contenteditable]") || document.querySelector("dialog[open]") || bilesenAcik()) return;
  e.preventDefault();
  cizimGizle(!cizimlerGizli());
}, "cubuk");

// Yardımdaki kısayol listesi: araçlarınki kayıttan, öbürleri sabit. Tek yerden üretilir ki ipucuyla aynı kalsın.
function kisayolListesi() {
  const el = $("#kisayollar");
  if (!el) return;
  const araclar = aracSirasi();
  const tus = cubukTusu;
  el.innerHTML = [
    ...[...araclar, IMLEC_ARACLARI.silgi].filter(cubukAracTusu).map((t) => [cubukAracTusu(t), aracGorunenAdi(t)]),
    ["Esc", "İmleç / vazgeç"], ["R", "Replay: başlangıç seç"], ["→", "Sonraki mum"], ["←", "Bir mum geri"],
    ["Boşluk", "Oynat / durdur"], ["+ / −", "Oynatma hızı"],
    ...araclar.filter((t) => t.nokta === "cok" && !t.enCok).slice(0, 1).map((t) => [tus("bitir", "Enter"), `${t.ad}'ı bitir`]),
    [tus("kopyala", "Ctrl+C") + " / " + tus("yapistir", "Ctrl+V"), "Çizimi kopyala / yapıştır"], [tus("cogalt", "Ctrl+D"), "Seçili çizimi çoğalt"],
    ["Ctrl+sürükle", "Çizimi kopyalayarak taşı"], ["Shift", "İki noktalı çizgiyi 0°, 45° veya 90° açıya oturt"],
    [tus("sil", "Delete"), "Seçili çizimi sil"], [tus("geri", "Ctrl+Z") + " / " + tus("ileri", "Ctrl+Y"), "Çizimde geri al / ileri al"],
    [tus("gizle", "Ctrl+Alt+H"), "Çizimleri gizle / göster"],
  ].map(([tus, ad]) => `<div class="kisayol"><kbd>${kacis(tus)}</kbd><span>${kacis(ad)}</span></div>`).join("");
}

// ─── Seçili çizimin ayarları (ikinci satır) ───────────────────────────────────
// Grafiğin üstündeki ikinci satırda (Masa: grafiğin üstüne binmez): çizimin adı, stil kontrolleri, (varsa) ayar
// düğmesi, Sil, seçimi bırak. Bir çizim seçiliyken bilgi satırının yerini alır (#satir.secili). Yalnızca seçim ya da
// çizimin biçimi (türü, durumu, kilidi) değişince yeniden kurulur, her karede değil; yapım ve sürükleme sürerken
// gizlidir. Kurulduktan sonra "cubuk" olayı yayılır (c, kap): stil arayüzü (js/cizim/stil.js) renk, kalınlık,
// çizgi tipi, hazır renk ve şablon kontrollerini satırın içindeki [data-cubuk-ek] öğesine koyar. Öğe
// "contents"tir: boşken yer tutmaz. Stil değişince satır yeniden kurulmaz; stil arayüzü kontrollerini yerinde
// günceller. (Adı "çubuk" kaldı: olay ve tür kancası adları değişmesin.)
//
// Tür çubuğu iki alanla yönlendirebilir (ikisi de isteğe bağlı):
//   ayarCubukta: false   ayarlar(c) kancası olsa da dişli düğmesi çıkmaz (ör. kutu: çift tık metni düzenler)
//   cubuk(c) → { ad?, ek?, silYazi?, silIpucu?, anahtar? }
//     ad        çubuktaki ad (yoksa türün ad'ı)
//     ek        adın yanındaki durum yazısı (" · bekleyen emir"); yoksa c.durum'dan ("açık işlem", "kapandı")
//     silYazi   verilirse Sil düğmesi yazılı olur ("İptal et"); yoksa yalnızca çöp simgesi
//     silIpucu  Sil düğmesinin ipucu
//     anahtar   değişince çubuk yeniden kurulur (türün kendi durumu). Her "cizim" olayında çağrılır: ucuz olmalı.
// İşlem araçlarında (grup: "islem") Sil düğmesi her zaman yazılıdır: "İptal et" ile "Sil" ayrımı okunmalı.
let cubukDurumu = "";
function cubukBilgisi(c, tur) {
  const k = (typeof tur?.cubuk === "function" && turCagir(c, "cubuk", null)) || {};
  const islem = tur?.grup === "islem";
  return {
    ad: k.ad ?? cizimAdi(c),
    ek: k.ek ?? (c.durum === "acik" ? " · açık işlem" : c.durum === "kapali" ? " · kapandı" : ""),
    silYazi: k.silYazi ?? (islem ? (c.durum === "acik" ? "İptal et" : "Sil") : ""),
    silIpucu: k.silIpucu ?? (c.durum === "kapali" ? "Grafikten siler; defterdeki kayıt kalır" : "Sil"),
    anahtar: k.anahtar ?? "",
  };
}
function cubukGuncelle() {
  const c = cizim.surukle || cizim.yapim ? null : seciliCizim();
  const tur = c ? cizim.turler[c.tur] : null;
  const b = c ? cubukBilgisi(c, tur) : null;
  const d = c ? [c.id, c.tur, c.durum || "", c.kilit || "", cizimKilitliMi(c), !!c.kilitli, b.ad, b.ek, b.silYazi, b.anahtar].join("|") : "";
  if (d === cubukDurumu) return;
  cubukDurumu = d;
  const el = $("#cizim-ayar");
  $("#satir").classList.toggle("secili", !!c);
  if (!c) { el.textContent = ""; return; }
  const normal = cizimGrubuMu(c);
  const ayar = normal || (typeof tur?.ayarlar === "function" && tur.ayarCubukta !== false);
  const ekDugme = (id, ad, ozellik = "") =>
    `<button type="button" class="cubuk-dugme" data-cubuk="${id}" data-ipucu="${ad}" aria-label="${ad}" ${ozellik}>${ikonSvg(CUBUK_IKON[id])}</button>`;
  el.innerHTML = `<span class="cubuk-ad">${kacis(b.ad)}<span class="cubuk-ek">${kacis(b.ek)}</span></span><span class="cubuk-icerik" data-cubuk-ek></span>` +
    `<span class="bosluk"></span>` +
    (normal ? ekDugme("kopyala", "Kopyala", 'data-tus="Ctrl+D"') +
      ekDugme("kilit", c.kilitli ? "Kilidi aç" : "Kilitle", `aria-pressed="${!!c.kilitli}"`) +
      ekDugme("sira", "Çizim sırası", 'aria-haspopup="dialog" aria-expanded="false"') : "") +
    (ayar ? `<button type="button" class="cubuk-dugme" data-cubuk="ayar" data-ipucu="Ayarlar" data-ek="Çizime çift tık da açar" aria-label="Ayarlar">${ikonSvg(CUBUK_IKON.ayar)}</button>` : "") +
    `<button type="button" class="cubuk-dugme cubuk-sil${b.silYazi ? " yazili" : ""}" data-cubuk="sil" data-ipucu="${kacis(b.silIpucu)}" data-tus="Delete"
       ${b.silYazi ? "" : `aria-label="Sil"`}>${ikonSvg(CUBUK_IKON.sil)}${b.silYazi ? `<span>${kacis(b.silYazi)}</span>` : ""}</button>` +
    `<button type="button" class="cubuk-dugme" data-cubuk="birak" data-ipucu="Seçimi bırak" data-tus="Esc" aria-label="Seçimi bırak">${ikonSvg(CUBUK_IKON.birak)}</button>`;
  olay.yay("cubuk", c, el.querySelector("[data-cubuk-ek]"));
}
function cubukSiraMenusu(c, capa) {
  const icerik = blOge("div", "cizim-sira-menu");
  for (const [yazi, one] of [["Öne al", true], ["Arkaya al", false]]) {
    icerik.append(yaziDugme({ yazi, tikla: () => { acilirKutu.kapat(); cizimSirala(c, one); } }));
  }
  capa.setAttribute("aria-expanded", String(acilirKutu.ac(capa, icerik, {
    etiket: "Çizim sırası", hiza: "sag", odak: icerik.firstElementChild,
    kapaninca: () => capa.setAttribute("aria-expanded", "false"),
  })));
}

dinle("#cizim-ayar", "click", (e) => {
  const b = e.target.closest("[data-cubuk]");
  const c = seciliCizim();
  if (!b || !c) return;
  if (b.dataset.cubuk === "sil") cizimSil(c);
  else if (b.dataset.cubuk === "birak") { cizim.secili = null; yenidenCiz(); }
  else if (b.dataset.cubuk === "kopyala") cizimCogalt(c);
  else if (b.dataset.cubuk === "kilit") {
    cizimKilidiDegistir(c);
    $("#cizim-ayar [data-cubuk='kilit']")?.focus({ preventScroll: true });
  }
  else if (b.dataset.cubuk === "sira") cubukSiraMenusu(c, b);
  else cizimAyarAc(c);
}, "cubuk");
// Satırdaki bir düğme odaktayken Boşluk/Enter onu çalıştırır; aynı tuş sayfanın kısayoluna da gitmesin (Boşluk = oynat).
dinle("#cizim-ayar", "keydown", (e) => {
  if ((e.key === " " || e.key === "Enter") && e.target.closest("button")) e.stopPropagation();
}, "cubuk");

// Çizimlerde ya da seçimde bir şey değişti (js/cizim/katman.js yenidenCiz).
olay.dinle("cizim", cubukGuncelle, "cubuk");
// Yeni bir tür kaydedildi: araç çubuğu ve kısayol listesi yeniden üretilir.
olay.dinle("turler", () => { aracCubugu(); kisayolListesi(); }, "cubuk");

aracCubugu();
kisayolListesi();

modulHazir("cubuk");
