"use strict";

// Stil arayüzü: seçili çizim çubuğundaki hızlı kontroller (renk, dolgu + opaklık, kalınlık, çizgi tipi, hazır
// renkler, metin, açma/kapama seçenekleri) ve Şablon menüsü (kaydet / uygula / sil / varsayılan yap / varsayılana
// dön). js/cizim/cubuk.js'ten sonra yüklenir.
//
// Veri modeli js/cizim/cekirdek.js'te (cizimStili, stilYaz, varsayilanStilYaz/Sifirla, sablonlar, sablonKaydet/
// Sil/Uygula); kontroller js/bilesen/'deki hazır bileşenlerdir. Burada yalnızca ikisi birbirine bağlanır.
//
// Çubuk her yeniden kurulduğunda "cubuk" olayı gelir (c, kap): kontroller kap'ın ([data-cubuk-ek]) içine konur.
// Hangi kontrollerin çıkacağını türün tanımı söyler:
//   stilAlanlari: [{ alan, tip, ad?, saydamlik?, ikon?, kisisel?, yerTutucu? }, …]
//     tip "renk"      renk düğmesi (türde dolgu da varsa içi boş çerçeve olarak görünür: kenar rengi)
//         "dolgu"     renk düğmesi + opaklık; opaklık `saydamlik` adlı alana yazılır
//         "kalinlik"  kalınlık listesi · "cizgi"  çizgi tipi listesi (düz / kesik / noktalı)
//         "anahtar"   açık/kapalı ikon düğmesi (ör. kutunun "sağa uzat"ı); `ikon` 20×20 viewBox'ın içi
//         "metin"     kısa yazı (ör. kutunun etiketi); düğme küçük bir yazı kutusu açar
//         "hiza"      metnin yatay hizası: sol / orta / sağ üç ikon düğmesi; değer "sol" | "orta" | "sag" (yoksa sol)
//     kisisel: true   alan o çizime özeldir (metin): şablona ve varsayılana girmez, şablon uygulanınca korunur
//   hazirStiller: [{ ad, stil, ikon? }, …]   tek tıkla uygulanan hazır stiller; ikon 20×20 SVG içeriğidir
// stilAlanlari olmayan türde (Fibonacci, Long/Short) çubuğa hiçbir şey eklenmez: onlar kendi arayüzünü kurar.
//
// Değişiklik stilYaz ile anında çizime işlenir ve kaydedilir. Çubuk stil değişince yeniden kurulmaz; kontroller
// yerinde güncellenir (açık renk seçici kapanmasın, düğmeler kıpırdamasın).

const STIL_MODUL = "stil";
const STIL_METIN_SINIRI = 60;
const stilMetinAlani = { alan: "metin", tip: "metin", ad: "Metin", kisisel: true, pencerede: true };
const STIL_IKON = {
  sablon: '<rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
    '<rect x="11" y="3.5" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
    '<rect x="3.5" y="11" width="5.5" height="5.5" rx="1" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
    '<path d="M13.75 11.2v5.1M11.2 13.75h5.1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  metin: '<path d="M5 6.5V5h10v1.5M10 5v10M8 15h4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  hiza_sol: '<path d="M4 5.5h12M4 9h7M4 12.5h12M4 16h7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  hiza_orta: '<path d="M4 5.5h12M6.5 9h7M4 12.5h12M6.5 16h7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  hiza_sag: '<path d="M4 5.5h12M9 9h7M4 12.5h12M9 16h7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
};
const STIL_HIZALAR = [["sol", "Metni sola hizala"], ["orta", "Metni ortala"], ["sag", "Metni sağa hizala"]];

const stilAlanlariOf = (tur) => (Array.isArray(cizim.turler[tur]?.stilAlanlari) ? cizim.turler[tur].stilAlanlari : []);
// Çizime özel alanların (kisisel) o çizimdeki değerleri.
function stilKisisel(c) {
  const s = {};
  for (const a of stilAlanlariOf(c.tur)) if (a.kisisel && c.stil && a.alan in c.stil) s[a.alan] = c.stil[a.alan];
  return s;
}
// Şablona ve varsayılana yazılan stil: çizimin görünen stili, çizime özel alanlar hariç.
function stilPaylasilan(c) {
  const s = cizimStili(c);
  for (const a of stilAlanlariOf(c.tur)) if (a.kisisel) delete s[a.alan];
  return s;
}

// Şablonu uygular; çizime özel alanlar (metin) yerinde kalır.
function stilSablonUygula(c, ad) {
  const k = stilKisisel(c);
  const sablon = sablonlar(c.tur).find((s) => sablonAdiAyni(s.ad, ad));
  if (!sablon) return false;
  c.stil = { ...stilKopya(sablon.stil), ...k };
  cizimDegisti();
  return true;
}
// "Varsayılana dön": türün kullanıcı varsayılanı silinir ve bu çizim kendi stilini bırakır (çizime özel alanlar hariç).
function stilVarsayilanaDon(c) {
  const k = stilKisisel(c);
  if (Object.keys(k).length) c.stil = k; else delete c.stil;
  cizimKaydet();
  varsayilanStilSifirla(c.tur);
}

function stilSablonMenusu(c, capa) {
  const tur = cizim.turler[c.tur];
  sablonMenusu.ac(capa, {
    hiza: "sag",
    sablonlar: () => sablonlar(c.tur),
    uygula: (ad) => stilSablonUygula(c, ad),
    kaydet: (ad) => sablonKaydet(c.tur, ad, stilPaylasilan(c)),
    sil: (ad) => sablonSil(c.tur, ad),
    varsayilanYap() {
      varsayilanStilYaz(c.tur, stilPaylasilan(c));
      bildir(`Yeni çizilen her ${(tur?.ad || c.tur).toLocaleLowerCase("tr")} bu stille başlayacak.`);
    },
    varsayilanaDon: () => stilVarsayilanaDon(c),
    kapaninca: () => capa.setAttribute?.("aria-expanded", "false"),
  });
  capa.setAttribute?.("aria-expanded", String(sablonMenusu.acik));
}

// Metin alanını düzenleyen küçük kutu: yazarken anında çizime işlenir; Enter ya da dışarı tık kapatır.
function stilMetinAc(c, a, capa) {
  const girdi = blOge("input", "bl-girdi stil-metin-girdi", { type: "text", maxlength: String(STIL_METIN_SINIRI),
    placeholder: a.yerTutucu || a.ad || "Metin", autocomplete: "off", spellcheck: "false", "aria-label": a.ad || "Metin" });
  girdi.value = cizimStili(c)[a.alan] || "";
  dinle(girdi, "input", () => stilYaz(c, { [a.alan]: girdi.value }), STIL_MODUL);
  dinle(girdi, "keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); acilirKutu.kapat(); } }, STIL_MODUL);
  const acildi = acilirKutu.ac(capa, blOge("div", "stil-metin", null, [girdi]), {
    etiket: a.ad || "Metin", hiza: "orta", odak: girdi,
    // Baştaki ve sondaki boşluk kutu kapanırken atılır (yazarken atılsa kelime arası boşluk yazılamazdı).
    kapaninca() {
      const yazi = String(cizimStili(c)[a.alan] ?? ""), kirpik = yazi.trim();
      if (kirpik !== yazi && cizimler().includes(c)) stilYaz(c, { [a.alan]: kirpik });
    },
  });
  if (acildi) girdi.select();
  return acildi;
}

// Seçili çizimin metin alanını düzenlemeye açar (türün ayarlar(c) kancasından: kutuya çift tık). Çubuktaki
// metin düğmesine bağlanır; çubuk o an yoksa bir şey yapmaz.
function stilMetinDuzenle(c) {
  if (!c || cizimKilitliMi(c) || seciliCizim() !== c) return false;
  const dugme = document.querySelector("#cizim-ayar [data-stil-tip='metin']");
  if (!dugme || acilirKutu.acikMi(dugme)) return false;
  dugme.click();
  return true;
}

// ─── Çubuktaki kontroller ────────────────────────────────────────────────────
// Kurulu çubuk: { c, kap, imza, yazanlar: [stil → kontrolü güncelle, …] }
let stilCubuk = null;

const stilAyrac = () => blOge("span", "cubuk-ayrac", { "aria-hidden": "true" });

// Bir stil alanının kontrolü: { el, yaz(stil) }. Bilinmeyen tipte null (alan çubukta çıkmaz).
function stilKontrolu(c, a, alanlar) {
  const stil = cizimStili(c), yazStil = (d) => {
    if (c.tur === "metin" && c.stil) {
      if ("boyut" in d) delete c.stil.metinBoyut;
      if ("renk" in d) delete c.stil.metinRenk;
    }
    stilYaz(c, d);
  };
  if (a.tip === "renk") {
    // Türde dolgu da varsa bu renk kenarın rengidir: içi boş çerçeve olarak görünür.
    const kenar = alanlar.some((x) => x.tip === "dolgu");
    const el = renkDugmesi({ renk: c.tur === "metin" ? (stil.metinRenk || stil[a.alan]) : stil[a.alan], baslik: a.ad ? `${a.ad} rengi` : "Renk", sinif: kenar ? "stil-kenar" : "",
      degisince: (renk) => yazStil({ [a.alan]: renk }) });
    return { el, yaz: (s) => el.degerYaz(c.tur === "metin" ? (s.metinRenk || s[a.alan]) : s[a.alan]) };
  }
  if (a.tip === "dolgu") {
    const sAlan = a.saydamlik;
    const el = renkDugmesi({ renk: stil[a.alan], saydamlik: sAlan ? Number(stil[sAlan] ?? 1) : undefined, baslik: `${a.ad || "Dolgu"} rengi ve opaklık`,
      degisince: (renk, saydamlik) => yazStil(sAlan ? { [a.alan]: renk, [sAlan]: saydamlik } : { [a.alan]: renk }) });
    return { el, yaz: (s) => el.degerYaz(s[a.alan], sAlan ? Number(s[sAlan] ?? 1) : undefined) };
  }
  if (a.tip === "kalinlik") {
    // Türün varsayılanı listede olmayabilir (polyline: 1,5 px); o zaman listeye katılır.
    const simdi = Number(stil[a.alan]) || 1;
    // Tür kendi seçeneklerini verebilir (vurgulayıcı: kalın kalemler).
    const secenekler = [...new Set([...(Array.isArray(a.secenekler) ? a.secenekler : [1, 2, 3, 4]), simdi])].sort((x, y) => x - y);
    const el = kalinlikSecici({ deger: simdi, secenekler, baslik: a.ad || "Kalınlık", sinif: "bl-yalin", degisince: (k) => yazStil({ [a.alan]: k }) });
    return { el, yaz: (s) => el.degerYaz(Number(s[a.alan]) || 1) };
  }
  if (a.tip === "cizgi") {
    const el = cizgiTipiSecici({ deger: stil[a.alan] || "duz", baslik: a.ad || "Çizgi tipi", sinif: "bl-yalin", degisince: (tip) => yazStil({ [a.alan]: tip }) });
    return { el, yaz: (s) => el.degerYaz(s[a.alan] || "duz") };
  }
  if (a.tip === "anahtar") {
    const el = ikonDugme({ ikon: a.ikon || "", baslik: a.ad || a.alan, aktif: !!stil[a.alan], tikla: () => yazStil({ [a.alan]: !cizimStili(c)[a.alan] }) });
    const yaz = (s) => { el.classList.toggle("bl-aktif", !!s[a.alan]); el.setAttribute("aria-pressed", String(!!s[a.alan])); };
    yaz(stil);
    return { el, yaz };
  }
  if (a.tip === "metin") {
    const el = ikonDugme({ ikon: a.ikon || STIL_IKON.metin, baslik: a.ad || "Metin", aktif: !!stil[a.alan], tikla: () => stilMetinAc(c, a, el) });
    return { el, yaz: (s) => el.classList.toggle("bl-aktif", !!s[a.alan]) };
  }
  if (a.tip === "hiza") {
    // Üç düğme, biri basılı. Geçersiz ya da boş değer "sol" sayılır.
    const gecerli = (s) => (STIL_HIZALAR.some(([d]) => d === s[a.alan]) ? s[a.alan] : "sol");
    const dugmeler = STIL_HIZALAR.map(([deger, baslik]) => {
      const d = ikonDugme({ ikon: STIL_IKON[`hiza_${deger}`], baslik, tikla: () => yazStil({ [a.alan]: deger }) });
      d.dataset.hiza = deger;
      return d;
    });
    const el = blOge("span", "stil-hizalar", { role: "group", "aria-label": a.ad || "Metin hizası" }, dugmeler);
    const yaz = (s) => {
      const h = gecerli(s);
      dugmeler.forEach((d) => { const b = d.dataset.hiza === h; d.classList.toggle("bl-aktif", b); d.setAttribute("aria-pressed", String(b)); });
    };
    yaz(stil);
    return { el, yaz };
  }
  return null;
}

// Hazır seçenekler (kutunun renk çiftleri): küçük renkli kareler; geçerli stille aynı olan işaretli.
function stilHazirlar(c, hazirlar) {
  const ayni = (s, h) => Object.entries(h.stil).every(([alan, d]) => String(s[alan]).toLowerCase() === String(d).toLowerCase());
  const dugmeler = hazirlar.map((h) => {
    const ikonlu = typeof h.ikon === "string" && h.ikon.trim() !== "";
    const el = blOge("button", ikonlu ? "stil-hazir stil-hazir-ikon" : "stil-hazir", {
      type: "button", "aria-label": h.ad, "data-hazir": h.ad,
      html: ikonlu ? ikonSvg(h.ikon) : null,
      style: ikonlu ? null : `--stil-kenar:${h.stil.renk || h.stil.dolgu};--stil-dolgu:${h.stil.dolgu || h.stil.renk}`,
    });
    blIpucu(el, h.ad);
    dinle(el, "click", () => stilYaz(c, h.stil), STIL_MODUL);
    return el;
  });
  const el = blOge("span", "stil-hazirlar", { role: "group", "aria-label": "Hazır renkler" }, dugmeler);
  const yaz = (s) => dugmeler.forEach((d, k) => {
    const secili = ayni(s, hazirlar[k]);
    d.classList.toggle("secili", secili);
    d.setAttribute("aria-pressed", String(secili));
  });
  yaz(cizimStili(c));
  return { el, yaz };
}

olay.dinle("cubuk", (c, kap) => {
  stilCubuk = null;
  const tur = cizim.turler[c.tur], alanlar = stilAlanlariOf(c.tur).filter((a) => !a.pencerede);
  // Bileşenler yüklenemediyse (dosyası eksik) çubuk kontrolsüz kalır; ad ve Sil yine çalışır.
  if (!kap || !alanlar.length || typeof renkDugmesi !== "function" || typeof sablonMenusu !== "object") return;
  const yazanlar = [], ekle = (k, a) => {
    if (!k) return;
    if (a) { k.el.dataset.stilAlan = a.alan; k.el.dataset.stilTip = a.tip; }
    kap.append(k.el);
    yazanlar.push(k.yaz);
  };
  kap.append(stilAyrac());
  // Sıra: renkler ve çizgi (kalınlık, tip) | hazır renkler | metin ve seçenekler | şablon
  const cizgiTipleri = ["renk", "dolgu", "kalinlik", "cizgi"];
  for (const a of alanlar.filter((x) => cizgiTipleri.includes(x.tip))) ekle(guvenli(STIL_MODUL, stilKontrolu, null)(c, a, alanlar), a);
  if (Array.isArray(tur.hazirStiller) && tur.hazirStiller.length) { kap.append(stilAyrac()); ekle(stilHazirlar(c, tur.hazirStiller)); }
  const ekler = alanlar.filter((x) => !cizgiTipleri.includes(x.tip));
  if (ekler.length) kap.append(stilAyrac());
  for (const a of ekler) ekle(guvenli(STIL_MODUL, stilKontrolu, null)(c, a, alanlar), a);
  kap.append(stilAyrac());
  const sablon = ikonDugme({ ikon: STIL_IKON.sablon, baslik: "Şablon", tikla: () => stilSablonMenusu(c, sablon) });
  sablon.dataset.stil = "sablon";
  sablon.dataset.ek = "Kaydet, uygula, varsayılan yap";
  sablon.setAttribute("aria-haspopup", "dialog");
  kap.append(sablon, stilAyrac());
  stilCubuk = { c, kap, yazanlar, imza: JSON.stringify(cizimStili(c)) };
}, STIL_MODUL);

// Stil başka bir yoldan değişti (hazır renk, şablon, varsayılan, başka bir kontrol): kontroller yerinde güncellenir.
olay.dinle("cizim", () => {
  const d = stilCubuk;
  if (!d || cizim.surukle || !d.kap.isConnected || seciliCizim() !== d.c) return;
  const stil = cizimStili(d.c), imza = JSON.stringify(stil);
  if (imza === d.imza) return;
  d.imza = imza;
  for (const yaz of d.yazanlar) guvenli(STIL_MODUL, yaz)(stil);
}, STIL_MODUL);

modulHazir("stil");
