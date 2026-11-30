"use strict";

// Sol araç sütunu, araç kısayolları, yardımdaki kısayol listesi ve seçili çizimin ayarları (ikinci satır).
// Hepsi tür kaydından (cizim.turler) üretilir: yeni bir araç dosyası cizim.turEkle ile kaydolunca
// düğmesi, kısayolu ve yardım satırı kendiliğinden gelir. js/cizim/fare.js'ten sonra yüklenir.

// ─── Araç çubuğu ─────────────────────────────────────────────────────────────
// Araçların simgesi kendi tanımında (ikon); buradakiler çubuğun kendi düğmeleri.
const CUBUK_IKON = {
  imlec: '<path d="M5.5 3.5l9.5 6.3-4.2.9 2.5 4.8-1.8.9-2.5-4.8-3.5 2.6z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  birak: '<path d="M5.5 5.5l9 9M14.5 5.5l-9 9" stroke="currentColor" stroke-width="1.5"/>',
  sil: '<path d="M5 6h10M8 6V4.5h4V6M6.5 6l.7 10h5.6l.7-10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  gizle: '<path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M4 16L16 4" stroke="currentColor" stroke-width="1.4"/>',
  kilit: '<rect x="5" y="9" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 9V6.5a3 3 0 016 0V9" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  ayar: '<path d="M8.9 4.5L9.2 2.7L10.8 2.7L11.1 4.5L13.1 5.3L14.6 4.3L15.7 5.4L14.7 6.9L15.5 8.9L17.3 9.2L17.3 10.8L15.5 11.1L14.7 13.1L15.7 14.6L14.6 15.7L13.1 14.7L11.1 15.5L10.8 17.3L9.2 17.3L8.9 15.5L6.9 14.7L5.4 15.7L4.3 14.6L5.3 13.1L4.5 11.1L2.7 10.8L2.7 9.2L4.5 8.9L5.3 6.9L4.3 5.4L5.4 4.3L6.9 5.3z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.2" fill="none" stroke="currentColor" stroke-width="1.3"/>',
};
const ikonSvg = (icerik) => `<svg viewBox="0 0 20 20" aria-hidden="true">${icerik}</svg>`;

// Kayıtlı türler araç çubuğundaki sırayla: önce "cizim" grubu, sonra "islem" grubu; grup içinde sira'ya göre.
function aracSirasi(grup) {
  return Object.values(cizim.turler)
    .filter((t) => (grup ? t.grup === grup : true))
    .sort((a, b) => (a.grup === b.grup ? 0 : a.grup === "islem" ? 1 : -1) || a.sira - b.sira);
}

// İpucu üzerine gelince düğmenin sağında, tuşuyla birlikte çıkar (js/arayuz.js "İpucu"). Tuşlar aracın Türkçe
// adından: Y(atay), P(olyline), K(utu), F(ibonacci), A (çapalı VWAP; "çapa"nın Ç'si Türkçe klavyede ayrı tuş,
// İngilizce düzende yok), L(ong), S(hort).
function aracDugmesi(ad, ipucu, tus, ek, ikon) {
  return `<button type="button" class="arac" data-arac="${ad}" data-ipucu="${kacis(ipucu)}" ${tus ? `data-tus="${kacis(tus)}"` : ""} ${ek ? `data-ek="${kacis(ek)}"` : ""}
           aria-label="${kacis(ipucu)}" ${tus ? `aria-keyshortcuts="${tus === "Esc" ? "Escape" : kacis(tus)}"` : ""}>${ikonSvg(ikon)}</button>`;
}

function aracCubugu() {
  const dugme = (t) => aracDugmesi(t.kimlik, t.aracAdi || t.ad || t.kimlik, t.tus, t.ipucuEk, t.ikon || "");
  const cizimAraclari = aracSirasi("cizim"), islemAraclari = aracSirasi("islem");
  $("#araclar").innerHTML =
    aracDugmesi("imlec", "İmleç", "Esc", "", CUBUK_IKON.imlec) + `<div class="arac-ayrac"></div>` +
    cizimAraclari.map(dugme).join("") +
    (islemAraclari.length ? `<div class="arac-ayrac"></div>` + islemAraclari.map(dugme).join("") : "") +
    // Gizle / kilitle aç-kapa düğmeleri (Tur 8): durum ayar.cizimGizli / ayar.cizimKilitli; "aktif" = açık.
    `<button type="button" class="arac arac-alt${cizimlerGizli() ? " aktif" : ""}" id="cizim-gizle" aria-pressed="${cizimlerGizli()}" data-ipucu="Çizimleri gizle" data-tus="Ctrl+Alt+H"
       data-ek="Long/Short pozisyonları gizlenmez" aria-label="Çizimleri gizle" aria-keyshortcuts="Control+Alt+H">${ikonSvg(CUBUK_IKON.gizle)}</button>` +
    `<button type="button" class="arac${cizimlerKilitli() ? " aktif" : ""}" id="cizim-kilit" aria-pressed="${cizimlerKilitli()}" data-ipucu="Çizimleri kilitle"
       data-ek="Taşınmaz ve silinmez; pozisyonlar etkilenmez" aria-label="Çizimleri kilitle">${ikonSvg(CUBUK_IKON.kilit)}</button>` +
    `<button type="button" class="arac" id="hepsini-sil" data-ipucu="Bu paritedeki çizimleri sil"
       data-ek="Açık işlem silinmez" aria-label="Bu paritedeki çizimleri sil">${ikonSvg(CUBUK_IKON.sil)}</button>`;
  // Seçili aracın düğmesi işaretlenir (araç değişmez).
  document.querySelectorAll("#araclar [data-arac]").forEach((b) => b.classList.toggle("aktif", b.dataset.arac === cizim.arac));
  // Long/Short'un soluk hâli (replay kapalı ya da işlem var) pozisyon aracından gelir ("turler" olayında yeniden yazar).
}

// Araç düğmesine çift tık: aracın ayar penceresi varsa açılır (Fibonacci).
dinle("#araclar", "dblclick", (e) => {
  const ad = e.target.closest("[data-arac]")?.dataset.arac;
  const tur = ad && cizim.turler[ad];
  if (typeof tur?.ayarlar === "function") guvenli(ad, () => tur.ayarlar(null))();
}, "cubuk");

dinle("#araclar", "click", (e) => {
  const b = e.target.closest("[data-arac]");
  if (b) {
    aracSec(b.dataset.arac);
    // Türün seçilince yapacağı bir şey varsa (Long/Short'un ipucu bildirimi).
    const tur = cizim.turler[b.dataset.arac];
    if (typeof tur?.secilince === "function") guvenli(tur.kimlik, () => tur.secilince())();
  }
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

// ─── Araç kısayolları ────────────────────────────────────────────────────────
// Tek harfle araç seçilir (türün tus alanı). Araç, düğmesine tıklanmış gibi seçilir: tıklamadaki bütün
// davranış (Long/Short'un ipucu bildirimi) aynen geçerli olsun diye. Yazı kutusunda, açık bir pencerede
// ve Ctrl/Alt/Cmd ile basılınca çalışmaz (kisayolaKapali, js/arayuz.js). Sürükleme sürerken de
// çalışmaz: araç değişince yarım sürükleme sahipsiz kalırdı.
dinle(document, "keydown", (e) => {
  const tus = e.key?.toLowerCase();
  if (!tus || tus.length !== 1) return;
  const tur = Object.values(cizim.turler).find((t) => t.tus?.toLowerCase() === tus);
  if (!tur || kisayolaKapali(e) || cizim.surukle) return;
  e.preventDefault();
  $(`#araclar [data-arac="${tur.kimlik}"]`)?.click();
}, "cubuk");

// Ctrl+Alt+H: çizimleri gizle / göster. Tek harfli kısayolların aksine Ctrl+Alt ile çalışır (kisayolaKapali
// Ctrl/Alt'ı elediği için kendi denetimi: yazı kutusu, açık pencere ve bileşen yine engeller).
dinle(document, "keydown", (e) => {
  if (!(e.ctrlKey && e.altKey) || e.metaKey || e.shiftKey || e.code !== "KeyH") return;
  if (e.target.closest?.("input, select, textarea, [contenteditable]") || document.querySelector("dialog[open]") || bilesenAcik()) return;
  e.preventDefault();
  cizimGizle(!cizimlerGizli());
}, "cubuk");

// Yardımdaki kısayol listesi: araçlarınki kayıttan, öbürleri sabit. Tek yerden üretilir ki ipucuyla aynı kalsın.
function kisayolListesi() {
  const el = $("#kisayollar");
  if (!el) return;
  const araclar = aracSirasi();
  el.innerHTML = [
    ...araclar.filter((t) => t.tus?.length === 1).map((t) => [t.tus, t.aracAdi || t.ad || t.kimlik]),
    ["Esc", "İmleç / vazgeç"], ["R", "Replay: başlangıç seç"], ["→", "Sonraki mum"], ["←", "Bir mum geri"],
    ["Boşluk", "Oynat / durdur"], ["+ / −", "Oynatma hızı"],
    ...araclar.filter((t) => t.nokta === "cok").slice(0, 1).map((t) => ["Enter", `${t.ad}'ı bitir`]),
    ["Delete", "Seçili çizimi sil"], ["Ctrl+Alt+H", "Çizimleri gizle / göster"],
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
    ad: k.ad ?? tur?.ad ?? c.tur,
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
  const d = c ? [c.id, c.tur, c.durum || "", c.kilit || "", b.ad, b.ek, b.silYazi, b.anahtar].join("|") : "";
  if (d === cubukDurumu) return;
  cubukDurumu = d;
  const el = $("#cizim-ayar");
  $("#satir").classList.toggle("secili", !!c);
  if (!c) { el.textContent = ""; return; }
  const ayar = typeof tur?.ayarlar === "function" && tur.ayarCubukta !== false;
  el.innerHTML = `<span class="cubuk-ad">${kacis(b.ad)}<span class="cubuk-ek">${kacis(b.ek)}</span></span><span class="cubuk-icerik" data-cubuk-ek></span>` +
    `<span class="bosluk"></span>` +
    (ayar ? `<button type="button" class="cubuk-dugme" data-cubuk="ayar" data-ipucu="Ayarlar" data-ek="Çizime çift tık da açar" aria-label="Ayarlar">${ikonSvg(CUBUK_IKON.ayar)}</button>` : "") +
    `<button type="button" class="cubuk-dugme cubuk-sil${b.silYazi ? " yazili" : ""}" data-cubuk="sil" data-ipucu="${kacis(b.silIpucu)}" data-tus="Delete"
       ${b.silYazi ? "" : `aria-label="Sil"`}>${ikonSvg(CUBUK_IKON.sil)}${b.silYazi ? `<span>${kacis(b.silYazi)}</span>` : ""}</button>` +
    `<button type="button" class="cubuk-dugme" data-cubuk="birak" data-ipucu="Seçimi bırak" data-tus="Esc" aria-label="Seçimi bırak">${ikonSvg(CUBUK_IKON.birak)}</button>`;
  olay.yay("cubuk", c, el.querySelector("[data-cubuk-ek]"));
}
dinle("#cizim-ayar", "click", (e) => {
  const b = e.target.closest("[data-cubuk]");
  const c = seciliCizim();
  if (!b || !c) return;
  if (b.dataset.cubuk === "sil") cizimSil(c);
  else if (b.dataset.cubuk === "birak") { cizim.secili = null; yenidenCiz(); }
  else turCagir(c, "ayarlar");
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
