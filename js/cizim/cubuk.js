"use strict";

// Sol araç çubuğu, araç kısayolları, yardımdaki kısayol listesi ve seçili çizimin çubuğu.
// Hepsi tür kaydından (cizim.turler) üretilir: yeni bir araç dosyası cizim.turEkle ile kaydolunca
// düğmesi, kısayolu ve yardım satırı kendiliğinden gelir. js/cizim/fare.js'ten sonra yüklenir.

// ─── Araç çubuğu ─────────────────────────────────────────────────────────────
// Araçların simgesi kendi tanımında (ikon); buradakiler çubuğun kendi düğmeleri.
const CUBUK_IKON = {
  imlec: '<path d="M5 3l12 6.5-5.2 1.3L9.5 16z" fill="currentColor"/>',
  sil: '<path d="M5 6h10M8 6V4.5h4V6M6.5 6l.7 10h5.6l.7-10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
};
const ikonSvg = (icerik) => `<svg viewBox="0 0 20 20" class="size-5">${icerik}</svg>`;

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
    aracDugmesi("imlec", "İmleç", "Esc", "", CUBUK_IKON.imlec) +
    cizimAraclari.map(dugme).join("") +
    (islemAraclari.length ? `<div class="my-1 h-px w-6" style="background:var(--cizgi)"></div>` + islemAraclari.map(dugme).join("") : "") +
    `<div class="mt-auto"></div><button type="button" class="arac" id="hepsini-sil" data-ipucu="Bu paritedeki çizimleri sil"
       data-ek="Açık işlem silinmez" aria-label="Bu paritedeki çizimleri sil">${ikonSvg(CUBUK_IKON.sil)}</button>`;
  // Seçili aracın düğmesi işaretlenir (araç değişmez).
  document.querySelectorAll("#araclar [data-arac]").forEach((b) => b.classList.toggle("aktif", b.dataset.arac === cizim.arac));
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
  if (e.target.closest("#hepsini-sil")) {
    // Açık işlem korunur; kapanmış pozisyon kutuları silinebilir (defterdeki kayıt yerinde kalır).
    const silinecek = cizimler().filter((c) => c.durum !== "acik");
    if (!silinecek.length) return;
    if (!confirm(`${durum.parite} üzerindeki ${silinecek.length} çizim silinsin mi?`)) return;
    cizim.depo[durum.parite] = cizimler().filter((c) => c.durum === "acik");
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

// Yardımdaki kısayol listesi: araçlarınki kayıttan, öbürleri sabit. Tek yerden üretilir ki ipucuyla aynı kalsın.
function kisayolListesi() {
  const el = $("#kisayollar");
  if (!el) return;
  const araclar = aracSirasi();
  el.innerHTML = [
    ...araclar.filter((t) => t.tus?.length === 1).map((t) => [t.tus, t.aracAdi || t.ad || t.kimlik]),
    ["Esc", "İmleç / vazgeç"], ["R", "Replay: başlangıç seç"], ["→", "Sonraki mum"], ["Boşluk", "Oynat / durdur"],
    ...araclar.filter((t) => t.nokta === "cok").slice(0, 1).map((t) => ["Enter", `${t.ad}'ı bitir`]),
    ["Delete", "Seçili çizimi sil"],
  ].map(([tus, ad]) => `<div class="flex items-center gap-2"><kbd class="kbd kbd-xs min-w-7">${kacis(tus)}</kbd><span>${kacis(ad)}</span></div>`).join("");
}

// ─── Seçili çizim çubuğu ─────────────────────────────────────────────────────
// Grafiğin üst ortasında: çizimin adı (türün ad'ı), (varsa) ayarları, Sil. Yalnızca seçim ya da çizimin
// durumu değişince yeniden yazılır. Yeniden yazıldıktan sonra "cubuk" olayı yayılır (c, kap): stil arayüzü
// (js/cizim/stil.js) kontrollerini çubuğun içindeki [data-cubuk-ek] öğesine koyar. Öğe "contents"tir:
// boşken yer tutmaz.
let cubukDurumu = "";
function cubukGuncelle() {
  const c = cizim.surukle || cizim.yapim ? null : seciliCizim();
  const d = c ? `${c.id}|${c.durum || ""}|${c.kilit || ""}` : "";
  if (d === cubukDurumu) return;
  cubukDurumu = d;
  const el = $("#cizim-cubugu");
  el.classList.toggle("hidden", !c);
  el.classList.toggle("flex", !!c);
  if (!c) return;
  const tur = cizim.turler[c.tur];
  const ek = c.durum === "acik" ? " · açık işlem" : c.durum === "kapali" ? " · kapandı" : "";
  const silYazi = c.durum === "acik" ? "İptal et" : "Sil";
  el.innerHTML = `<span class="mr-1 text-base-content/70">${kacis(tur?.ad || c.tur)}${ek}</span><span class="contents" data-cubuk-ek></span>` +
    (tur?.ayarlar ? `<button type="button" class="btn btn-ghost btn-xs" data-cubuk="ayar">Ayarlar</button>` : "") +
    `<button type="button" class="btn btn-ghost btn-xs text-error" data-cubuk="sil"
       title="${c.durum === "kapali" ? "Grafikten siler; defterdeki kayıt kalır" : "Sil (Delete ya da sağ tık)"}">${ikonSvg(CUBUK_IKON.sil).replace("size-5", "size-4")} ${silYazi}</button>`;
  olay.yay("cubuk", c, el.querySelector("[data-cubuk-ek]"));
}
dinle("#cizim-cubugu", "click", (e) => {
  const b = e.target.closest("[data-cubuk]");
  const c = seciliCizim();
  if (!b || !c) return;
  if (b.dataset.cubuk === "sil") cizimSil(c);
  else turCagir(c, "ayarlar");
}, "cubuk");

// Çizimlerde ya da seçimde bir şey değişti (js/cizim/katman.js yenidenCiz).
olay.dinle("cizim", cubukGuncelle, "cubuk");
// Yeni bir tür kaydedildi: araç çubuğu ve kısayol listesi yeniden üretilir.
olay.dinle("turler", () => { aracCubugu(); kisayolListesi(); }, "cubuk");

aracCubugu();
kisayolListesi();

modulHazir("cubuk");
