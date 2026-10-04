"use strict";

// Şablon menüsü: bir düğmeye bağlı açılır menü. Kayıtlı şablonların listesi (tıkla = uygula, satırın sağında sil),
// "Şablon olarak kaydet…" (satır içinde ad kutusu; aynı ad varsa üstüne yazmayı sorar), "Varsayılan yap",
// "Varsayılana dön". Veri tutmaz: listeyi ve bütün işleri geri çağrılarla dışarıdan alır.
//
//   sablonMenusu.ac(capa, { sablonlar: () => [{ ad }], uygula(ad) {}, kaydet(ad) {}, sil(ad) {},
//                           varsayilanYap() {}, varsayilanaDon() {} });
//
// Arayüz: js/bilesen/OKU.md. Açılır kutu ve yardımcılar kontroller.js'te.

const BL_SABLON_MODUL = "sablon-menu";
const BL_SABLON_AD_SINIRI = 40;
const BL_SABLON_IKON = {
  kaydet: '<path d="M4.5 4.5h8.3l2.7 2.7v8.3h-11z M7 4.5v3.3h5V4.5 M7 15.5v-4.3h6v4.3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>',
  varsayilan: '<path d="M10 3.4l2 4.2 4.6.6-3.4 3.2.9 4.5-4.1-2.2-4.1 2.2.9-4.5-3.4-3.2 4.6-.6z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>',
  geri: '<path d="M5.2 7.6A5.6 5.6 0 1 1 4.4 10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M4.6 4v3.8h3.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
};
// Ad karşılaştırması büyük/küçük harfe bakmaz (Türkçe kurallarıyla: I–ı, İ–i).
const blAyniAd = (a, b) => a.toLocaleLowerCase("tr") === b.toLocaleLowerCase("tr");

// Menü satırı: [ikon] yazı (+ altında küçük açıklama).
function blMenuOgesi(yazi, ikon, tikla, aciklama) {
  const el = blOge("button", "bl-menu-oge", { type: "button" }, [
    ikon ? blOge("span", "bl-menu-ikon", { html: blSvg(ikon) }) : null,
    blOge("span", "bl-menu-metin", null, [
      blOge("span", "bl-menu-yazi", { yazi }),
      aciklama ? blOge("span", "bl-menu-aciklama", { yazi: aciklama }) : null,
    ]),
  ]);
  dinle(el, "click", tikla, BL_SABLON_MODUL);
  return el;
}

const sablonMenusu = {
  // Açıkken: { kok, secenek, mod, ad, hedef }. mod: null | "kaydet" (ad kutusu açık) | "ustune" (aynı ad var,
  // soruluyor) | "sil" (silme soruluyor). ad: kutuya yazılan; hedef: üstüne yazılacak ya da silinecek şablon.
  _d: null,

  get acik() { return !!sablonMenusu._d; },
  kapat() { if (sablonMenusu._d) acilirKutu.kapat(); },

  // Açtıysa true. Aynı çapada zaten açıksa kapatır ve false döner (düğmeye ikinci tık kapatır).
  ac(capa, secenek = {}) {
    if (acilirKutu.acikMi(capa) && !secenek.yeniden) { acilirKutu.kapat(); return false; }
    const kok = blOge("div", "bl-menu");
    const d = sablonMenusu._d = { kok, secenek, mod: null, ad: "", hedef: null };
    blOkGezinti(kok, ".bl-menu-oge");
    sablonMenusu._ciz();
    return acilirKutu.ac(capa, kok, {
      yeniden: true, sinif: "bl-acilir-menu", etiket: "Şablonlar", hiza: secenek.hiza, yon: secenek.yon,
      kapaninca() {
        if (sablonMenusu._d === d) sablonMenusu._d = null;
        if (secenek.kapaninca) guvenli(BL_SABLON_MODUL, secenek.kapaninca)();
      },
    });
  },

  // Şablon adları. sablonlar() [{ ad }] ya da düz ad listesi dönebilir; hata verirse liste boş sayılır.
  _adlar() {
    const s = sablonMenusu._d.secenek;
    const liste = s.sablonlar ? guvenli(BL_SABLON_MODUL, s.sablonlar, [])() : [];
    return (Array.isArray(liste) ? liste : []).map((x) => (typeof x === "string" ? x : x && x.ad)).filter((a) => typeof a === "string" && a);
  },

  // Menüyü duruma göre baştan kurar. odakBul(kok): kurulduktan sonra odağın gideceği öğe; yoksa odak kutunun
  // kendisinde kalır (odak sayfaya düşmesin: tuşlar sayfanın kısayollarına giderdi).
  _ciz(odakBul) {
    const d = sablonMenusu._d;
    if (!d) return;
    const s = d.secenek, adlar = sablonMenusu._adlar();
    const mod = (m, ek, odak) => { Object.assign(d, { mod: m }, ek); sablonMenusu._ciz(odak); };
    const cagir = (f, ...args) => guvenli(BL_SABLON_MODUL, f)(...args);

    const soru = (yazi, evetYazi, evet, vazgec, tehlike) => blOge("div", "bl-menu-soru", null, [
      blOge("div", "bl-menu-soru-yazi", { yazi }),
      blOge("div", "bl-menu-soru-dugmeler", null, [
        yaziDugme({ yazi: evetYazi, birincil: !tehlike, sinif: "bl-evet" + (tehlike ? " bl-tehlike" : ""), tikla: evet }),
        yaziDugme({ yazi: "Vazgeç", sinif: "bl-vazgec", tikla: vazgec }),
      ]),
    ]);
    const evetDugmesi = (kok) => kok.querySelector(".bl-evet");
    const adKutusu = (kok) => kok.querySelector(".bl-menu-ad");

    // 1) Kayıtlı şablonlar: tıkla = uygula, sağdaki çöp = sil (satır içinde sorar).
    const liste = blOge("div", "bl-menu-liste");
    if (!adlar.length) liste.append(blOge("div", "bl-menu-bos", { yazi: "Kayıtlı şablon yok" }));
    for (const ad of adlar) {
      if (d.mod === "sil" && d.hedef === ad) {
        liste.append(soru(`“${ad}” silinsin mi?`, "Sil", () => { cagir(s.sil, ad); mod(null, { hedef: null }); }, () => mod(null, { hedef: null }), true));
        continue;
      }
      const uygula = blMenuOgesi(ad, null, () => { acilirKutu.kapat(); if (s.uygula) cagir(s.uygula, ad); });
      const sil = s.sil ? blOge("button", "bl-menu-sil", { type: "button", "aria-label": `“${ad}” şablonunu sil`, html: BL_IKON.cop }) : null;
      if (sil) {
        blIpucu(sil, "Sil");
        dinle(sil, "click", () => mod("sil", { hedef: ad }, evetDugmesi), BL_SABLON_MODUL);
      }
      liste.append(blOge("div", "bl-menu-sablon", { "data-ad": ad }, [uygula, sil]));
    }
    const parcalar = [blOge("div", "bl-menu-baslik", { yazi: "Şablonlar" }), liste, blOge("div", "bl-ayrac")];

    // 2) Kaydet: satır → ad kutusu → (aynı ad varsa) üstüne yazma sorusu.
    if (s.kaydet) {
      if (d.mod === "kaydet") {
        const girdi = blOge("input", "bl-girdi bl-menu-ad", { type: "text", maxlength: String(BL_SABLON_AD_SINIRI),
          placeholder: "Şablon adı", autocomplete: "off", spellcheck: "false", "aria-label": "Şablon adı" });
        girdi.value = d.ad;
        dinle(girdi, "input", () => { d.ad = girdi.value; girdi.classList.remove("bl-hatali"); }, BL_SABLON_MODUL);
        dinle(girdi, "keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sablonMenusu._kaydet(); } }, BL_SABLON_MODUL);
        parcalar.push(blOge("div", "bl-menu-form", null,
          [girdi, yaziDugme({ yazi: "Kaydet", birincil: true, sinif: "bl-menu-kaydet", tikla: () => sablonMenusu._kaydet() })]));
      } else if (d.mod === "ustune") {
        parcalar.push(soru(`“${d.hedef}” zaten var. Üstüne yazılsın mı?`, "Üstüne yaz",
          () => sablonMenusu._kaydet(), () => mod("kaydet", { hedef: null }, adKutusu)));
      } else {
        parcalar.push(blMenuOgesi("Şablon olarak kaydet…", BL_SABLON_IKON.kaydet, () => mod("kaydet", { ad: "" }, adKutusu)));
      }
    }

    // 3) Varsayılan.
    if (s.varsayilanYap) {
      parcalar.push(blMenuOgesi("Varsayılan yap", BL_SABLON_IKON.varsayilan,
        () => { acilirKutu.kapat(); cagir(s.varsayilanYap); }, "Yeni çizimler böyle başlar"));
    }
    if (s.varsayilanaDon) {
      parcalar.push(blMenuOgesi("Varsayılana dön", BL_SABLON_IKON.geri, () => { acilirKutu.kapat(); cagir(s.varsayilanaDon); }));
    }

    d.kok.replaceChildren(...parcalar);
    const kutu = d.kok.closest(".bl-acilir");
    if (!kutu) return;                       // henüz açılmadı: odağı ve yeri ac() ayarlar
    acilirKutu.konumla();
    const hedef = (odakBul && odakBul(d.kok)) || kutu;
    hedef.focus({ preventScroll: true });
    if (hedef.select) hedef.select();
  },

  // Ad kutusundaki adla kaydeder. Boş ad: kutu kızarır. Aynı ad varsa önce sorar; "Üstüne yaz" denince var olan
  // şablonun adıyla (yazımı aynen korunarak) kaydeder.
  _kaydet() {
    const d = sablonMenusu._d;
    if (!d) return;
    const ad = d.ad.trim();
    if (!ad) {
      const girdi = d.kok.querySelector(".bl-menu-ad");
      if (girdi) { girdi.classList.add("bl-hatali"); girdi.focus(); }
      return;
    }
    const mevcut = sablonMenusu._adlar().find((a) => blAyniAd(a, ad));
    if (mevcut && d.mod !== "ustune") {
      Object.assign(d, { mod: "ustune", hedef: mevcut });
      return sablonMenusu._ciz((kok) => kok.querySelector(".bl-evet"));
    }
    const kaydedilen = mevcut || ad;
    guvenli(BL_SABLON_MODUL, d.secenek.kaydet)(kaydedilen);
    Object.assign(d, { mod: null, ad: "", hedef: null });
    // Odak yeni satıra: kullanıcı şablonun listeye girdiğini görür.
    sablonMenusu._ciz((kok) => [...kok.querySelectorAll(".bl-menu-sablon")].find((x) => x.dataset.ad === kaydedilen)?.querySelector(".bl-menu-oge"));
  },
};

modulHazir("sablon-menu");
