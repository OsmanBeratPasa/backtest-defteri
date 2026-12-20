"use strict";

// Çalışma alanı (Tur 51): görünüm (ayar.gorunum), göstergeler ve ayarları, yerleşim ve sağ panel
// genişliği/sekmesi/açıklığını adla kaydeder, tek tıkla geri çağırır, önceki düzene döner, yeniden
// adlandırır, üstüne yazar, siler ve JSON olarak dışa/içe aktarır.
//
// Kural: parite, zaman dilimi, replay anı, çizimler, açık işlem, defter, oturum ve kör seans ASLA değişmez.
// Uygularken sayfa yenilenmez. Başka modüllerin yalnız açık işlevleri (typeof korumalı) kullanılır.
// Depo alanı: ayar.calismaAlani = [{ ad, deger }] (en çok 20).

const CA_MODUL = "calisma-alani";
const CA_SINIR = 20;
const CA_AD_SINIRI = 40;
const CA_DOSYA_SINIRI = 256 * 1024;
const CA_OGE_SINIRI = 100;
const CA_METIN_SINIRI = 256;
const CA_DIZI_SINIRI = 64;
const CA_ANAHTAR_SINIRI = 64;
const CA_DUGUM_SINIRI = 512;
const CA_TUR = "backtest-calisma-alani";
const CA_SURUM = 1;
const CA_YASAK = new Set(["__proto__", "constructor", "prototype"]);
const CA_DUZENLER = ["tek", "ikili", "uclu"];
const CA_LEJANT_MODLARI = ["tam", "ad", "dar"];
const CA_GOSTERGE_AYARLARI = [
  "gostergeAyar", "capa", "rvwapPencere", "hacimProfili", "marketProfili",
  "hacimOrtUzunluk", "cvdSifirlama", "killzone", "quarterly", "barbarLevels",
  "footprintAdim", "footprintStil",
];
const CA_AYAR_SAHIBI = {
  capa: "vwap",
  rvwapPencere: "rvwap",
  hacimProfili: "hacim-profili",
  marketProfili: "market-profili",
  hacimOrtUzunluk: "hacim-ort",
  cvdSifirlama: "cvd",
  killzone: "killzone",
  quarterly: "quarterly",
  barbarLevels: "barbar-levels",
  footprintAdim: "footprint",
  footprintStil: "footprint",
};

const CA_IKON = {
  ana: '<rect x="2.5" y="3.5" width="15" height="13" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2.5 7h15M9 7v9.5" stroke="currentColor" stroke-width="1.4"/><path d="M5 10h2M5 12.5h2M11.5 10h3.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
  geri: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 8A5.5 5.5 0 1 1 5 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M5 4.2V8h3.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ustune: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 4.5h8.3l2.7 2.7v8.3h-11zM7 4.5v3.3h5V4.5M7 15.5v-4.3h6v4.3" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>',
  adlandir: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 13.5l8.8-8.8 2.5 2.5L6.5 16H4v-2.5zM11.3 6.2l2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>',
  sil: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 6h10M8 6V4.5h4V6M6.5 6l.7 10h5.6l.7-10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  disa: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.5v8.5m-3.5-3.5L10 12l3.5-3.5M4 13.5v2a1 1 0 001 1h10a1 1 0 001-1v-2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ice: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 12V3.5M6.5 7L10 3.5 13.5 7M4 13.5v2a1 1 0 001 1h10a1 1 0 001-1v-2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

const caDuzNesne = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const caAyniAd = (a, b) => String(a).toLocaleLowerCase("tr-TR") === String(b).toLocaleLowerCase("tr-TR");
const caBildir = (mesaj, tur = "info") => { if (typeof bildir === "function") bildir(mesaj, tur); };

function caKopya(v, derinlik = 0, sayac = { n: 0 }) {
  if (derinlik > 8 || sayac.n >= CA_DUGUM_SINIRI) return undefined;
  if (v == null) return v === null ? null : undefined;
  sayac.n++;
  if (typeof v === "boolean") return v;
  if (typeof v === "string") return v.length > CA_METIN_SINIRI ? v.slice(0, CA_METIN_SINIRI) : v;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (Array.isArray(v)) {
    const out = [];
    for (const oge of v) {
      if (out.length >= CA_DIZI_SINIRI || sayac.n >= CA_DUGUM_SINIRI) break;
      const k = caKopya(oge, derinlik + 1, sayac);
      if (k !== undefined) out.push(k);
    }
    return out;
  }
  if (!caDuzNesne(v)) return undefined;
  const out = {};
  let anahtarSay = 0;
  for (const [a, d] of Object.entries(v)) {
    if (anahtarSay >= CA_ANAHTAR_SINIRI || sayac.n >= CA_DUGUM_SINIRI) break;
    if (CA_YASAK.has(a) || a.length > 64) continue;
    const k = caKopya(d, derinlik + 1, sayac);
    if (k !== undefined) { out[a] = k; anahtarSay++; }
  }
  return out;
}

function caTekrarsizDizi(ham, enCok = 128) {
  if (!Array.isArray(ham)) return [];
  const goruldu = new Set();
  const out = [];
  for (const x of ham) {
    if (typeof x !== "string" || !x || x.length > 64 || goruldu.has(x)) continue;
    goruldu.add(x);
    out.push(x);
    if (out.length >= enCok) break;
  }
  return out;
}

function caDogrulaDeger(ham) {
  if (!caDuzNesne(ham)) return null;
  const deger = {};
  let varMi = false;

  if (caDuzNesne(ham.gorunum)) {
    deger.gorunum = typeof gorunumCekirdek !== "undefined" && typeof gorunumCekirdek.dogrula === "function"
      ? gorunumCekirdek.dogrula(ham.gorunum)
      : (caKopya(ham.gorunum) || { ortak: {}, dark: {}, light: {} });
    varMi = true;
  }

  if (caDuzNesne(ham.gostergeler)) {
    const secili = caTekrarsizDizi(ham.gostergeler.secili);
    const seciliKume = new Set(secili);
    const gizli = caTekrarsizDizi(ham.gostergeler.gizli).filter((k) => seciliKume.has(k));
    const g = { secili, gizli };
    if (CA_LEJANT_MODLARI.includes(ham.gostergeler.lejantModu)) {
      g.lejantModu = ham.gostergeler.lejantModu;
    }
    const ayarlar = {};
    if (caDuzNesne(ham.gostergeler.ayarlar)) {
      for (const k of CA_GOSTERGE_AYARLARI) {
        if (!Object.prototype.hasOwnProperty.call(ham.gostergeler.ayarlar, k)) continue;
        const c = caKopya(ham.gostergeler.ayarlar[k]);
        if (c !== undefined) ayarlar[k] = c;
      }
    }
    g.ayarlar = ayarlar;
    deger.gostergeler = g;
    varMi = true;
  }

  if (caDuzNesne(ham.yerlesim)) {
    const duzen = CA_DUZENLER.includes(ham.yerlesim.duzen) ? ham.yerlesim.duzen : "tek";
    const hamZd = Array.isArray(ham.yerlesim.zd) ? ham.yerlesim.zd : [];
    const zdGecerli = (z) => typeof z === "string" && (typeof ZD === "undefined" || Object.hasOwn(ZD, z));
    const zd = [
      zdGecerli(hamZd[0]) ? hamZd[0] : "1D",
      zdGecerli(hamZd[1]) ? hamZd[1] : "15m",
    ];
    const yon = ham.yerlesim.yon === "dikey" ? "dikey" : "yatay";
    const anaOran = Number.isFinite(ham.yerlesim.anaOran) && ham.yerlesim.anaOran >= 35 && ham.yerlesim.anaOran <= 80
      ? Math.round(ham.yerlesim.anaOran) : 62;
    const imlecEsle = ham.yerlesim.imlecEsle !== false;
    const olcekEsle = ham.yerlesim.olcekEsle === true;
    deger.yerlesim = { duzen, zd, yon, anaOran, imlecEsle, olcekEsle };
    varMi = true;
  }

  if (caDuzNesne(ham.panel)) {
    const panel = {};
    if (typeof ham.panel.acik === "boolean") panel.acik = ham.panel.acik;
    if (Number.isFinite(ham.panel.genislik)) {
      panel.genislik = Math.min(480, Math.max(240, Math.round(ham.panel.genislik)));
    }
    if (typeof ham.panel.sekme === "string" && ham.panel.sekme && ham.panel.sekme.length <= 32) {
      panel.sekme = ham.panel.sekme;
    }
    if (ham.panel.yan === "sol" || ham.panel.yan === "sag") {
      panel.yan = ham.panel.yan;
    }
    if (Object.keys(panel).length) {
      deger.panel = panel;
      varMi = true;
    }
  }

  return varMi ? deger : null;
}

function caDogrulaKayit(k) {
  if (!caDuzNesne(k) || typeof k.ad !== "string") return null;
  const ad = k.ad.trim().slice(0, CA_AD_SINIRI);
  if (!ad) return null;
  const deger = caDogrulaDeger(k.deger);
  if (!deger) return null;
  return { ad, deger };
}

function caJsonDogrula(girdi) {
  let nesne = girdi;
  if (typeof girdi === "string") {
    if (girdi.length > CA_DOSYA_SINIRI) return { gecerli: false, hata: "Dosya çok büyük (en çok 256 KB)." };
    try { nesne = JSON.parse(girdi); }
    catch { return { gecerli: false, hata: "Dosya okunamadı: geçerli bir JSON değil." }; }
  }
  if (!caDuzNesne(nesne)) return { gecerli: false, hata: "Geçersiz çalışma alanı dosyası." };
  if (nesne.tur !== CA_TUR) return { gecerli: false, hata: "Bu dosya bir çalışma alanı dışa aktarımı değil." };
  if (!Number.isInteger(nesne.surum) || nesne.surum < 1) return { gecerli: false, hata: "Çalışma alanı sürümü geçersiz." };
  if (nesne.surum > CA_SURUM) return { gecerli: false, hata: `Bu dosya daha yeni bir sürümle (sürüm ${nesne.surum}) oluşturulmuş.` };

  const hamListe = Array.isArray(nesne.alanlar) ? nesne.alanlar : (nesne.ad !== undefined ? [nesne] : null);
  if (!hamListe) return { gecerli: false, hata: "Çalışma alanı listesi eksik veya bozuk." };
  if (hamListe.length > CA_OGE_SINIRI) return { gecerli: false, hata: `Dosyada çok fazla çalışma alanı var (en çok ${CA_OGE_SINIRI}).` };

  const alanlar = [];
  const goruldu = new Map();
  let atlanan = 0;
  for (const oge of hamListe) {
    const kayit = caDogrulaKayit(oge);
    if (!kayit) { atlanan++; continue; }
    const anahtar = kayit.ad.toLocaleLowerCase("tr-TR");
    if (goruldu.has(anahtar)) {
      alanlar[goruldu.get(anahtar)] = kayit;
    } else {
      goruldu.set(anahtar, alanlar.length);
      alanlar.push(kayit);
    }
  }
  if (!alanlar.length) return { gecerli: false, hata: "İçe aktarılacak geçerli çalışma alanı bulunamadı." };
  return { gecerli: true, alanlar, atlanan };
}

function caMevcutOku() {
  const gorunum = typeof gorunumCekirdek !== "undefined" && typeof gorunumCekirdek.dogrula === "function"
    ? gorunumCekirdek.dogrula(ayar.gorunum)
    : (caKopya(ayar.gorunum) || { ortak: {}, dark: {}, light: {} });

  const gSecili = typeof gosterge !== "undefined"
    ? gosterge.liste.filter((g) => gosterge.secili(g.kimlik)).map((g) => g.kimlik)
    : [];
  const gGizli = typeof gosterge !== "undefined"
    ? gSecili.filter((k) => gosterge.gizli(k))
    : [];
  const lejantModu = typeof gosterge !== "undefined" && typeof gosterge.lejantModu === "function"
    ? gosterge.lejantModu()
    : (CA_LEJANT_MODLARI.includes(ayar.gostergeLejantModu) ? ayar.gostergeLejantModu : (ayar.gostergeLejantDar ? "dar" : "tam"));
  const gAyarlar = {};
  for (const k of CA_GOSTERGE_AYARLARI) {
    if (ayar[k] !== undefined) {
      const c = caKopya(ayar[k]);
      if (c !== undefined) gAyarlar[k] = c;
    }
  }

  const kaynakY = typeof ygDurum !== "undefined" && ygDurum
    ? ygDurum
    : (caDuzNesne(ayar.yerlesim) ? ayar.yerlesim : {});
  const yerlesim = {
    duzen: CA_DUZENLER.includes(kaynakY.duzen) ? kaynakY.duzen : "tek",
    zd: Array.isArray(kaynakY.zd) ? [kaynakY.zd[0] || "1D", kaynakY.zd[1] || "15m"] : ["1D", "15m"],
    yon: kaynakY.yon === "dikey" ? "dikey" : "yatay",
    anaOran: Number.isFinite(kaynakY.anaOran) && kaynakY.anaOran >= 35 && kaynakY.anaOran <= 80
      ? Math.round(kaynakY.anaOran) : 62,
    imlecEsle: kaynakY.imlecEsle !== false,
    olcekEsle: kaynakY.olcekEsle === true,
  };

  const acik = typeof sagSutunAcik === "function" ? sagSutunAcik() : ayar.sagSutun === true;
  const genislik = typeof sagGenislik === "number" && Number.isFinite(sagGenislik)
    ? sagGenislik
    : (Number.isFinite(ayar.sagGenislik) ? Math.min(480, Math.max(240, Math.round(ayar.sagGenislik))) : 280);
  const sekme = document.querySelector('#sag-sekmeler [aria-selected="true"]')?.dataset.bolum
    || (typeof ayar.sagSekme === "string" ? ayar.sagSekme : "emir");
  const yan = ayar.panelYan === "sol" ? "sol" : "sag";

  return {
    gorunum,
    gostergeler: { secili: gSecili, gizli: gGizli, lejantModu, ayarlar: gAyarlar },
    yerlesim,
    panel: { acik, genislik, sekme, yan },
  };
}

function caDegisenGostergeAyarlari(eski, yeni) {
  const zorla = new Set();
  for (const k of CA_GOSTERGE_AYARLARI) {
    const eVal = eski?.[k];
    const yVal = yeni?.[k];
    if (k === "gostergeAyar") {
      const eObj = caDuzNesne(eVal) ? eVal : {};
      const yObj = caDuzNesne(yVal) ? yVal : {};
      const anahtarlar = new Set([...Object.keys(eObj), ...Object.keys(yObj)]);
      for (const id of anahtarlar) {
        if (JSON.stringify(eObj[id]) !== JSON.stringify(yObj[id])) zorla.add(id);
      }
      continue;
    }
    if (JSON.stringify(eVal) !== JSON.stringify(yVal) && CA_AYAR_SAHIBI[k]) {
      zorla.add(CA_AYAR_SAHIBI[k]);
    }
  }
  return zorla;
}

// Görünüm, göstergeler, yerleşim ve paneli sayfa yenilemeden uygular; parite, zd, replay anı, çizim, açık işlem ve deftere dokunmaz.
function caDegerUygula(deger, eskiGrafikRenk) {
  if (typeof pencere !== "undefined" && pencere.acik) {
    guvenli(CA_MODUL, () => pencere.kapat())();
  }

  if (deger.gorunum) {
    if (typeof gorunumCekirdek !== "undefined") {
      if (typeof gorunumCekirdek.onizlemeYaz === "function") gorunumCekirdek.onizlemeYaz(null);
      ayar.gorunum = typeof gorunumCekirdek.dogrula === "function"
        ? gorunumCekirdek.dogrula(deger.gorunum) : caKopya(deger.gorunum);
    } else {
      ayar.gorunum = caKopya(deger.gorunum);
    }
    if (eskiGrafikRenk !== undefined) ayar.grafikRenk = caKopya(eskiGrafikRenk);
    else delete ayar.grafikRenk;
    if (typeof temaUygula === "function") guvenli(CA_MODUL, temaUygula)();
  }

  if (deger.gostergeler) {
    const eskiAyarlar = {};
    for (const k of CA_GOSTERGE_AYARLARI) {
      if (ayar[k] !== undefined) eskiAyarlar[k] = ayar[k];
    }
    const yeniAyarlar = caDuzNesne(deger.gostergeler.ayarlar) ? deger.gostergeler.ayarlar : {};
    const zorlaKur = caDegisenGostergeAyarlari(eskiAyarlar, yeniAyarlar);
    for (const k of CA_GOSTERGE_AYARLARI) {
      if (Object.prototype.hasOwnProperty.call(yeniAyarlar, k)) {
        const c = caKopya(yeniAyarlar[k]);
        if (c !== undefined) ayar[k] = c; else delete ayar[k];
      } else {
        delete ayar[k];
      }
    }
    if (deger.gostergeler.lejantModu && typeof gosterge?.lejantModuYaz === "function") {
      gosterge.lejantModuYaz(deger.gostergeler.lejantModu, false);
    }
    if (typeof gosterge?.durumUygula === "function") {
      gosterge.durumUygula(deger.gostergeler.secili, deger.gostergeler.gizli, { kaydet: false, zorlaKur });
    }
  }

  if (deger.yerlesim) {
    if (typeof ygYerlesimUygula === "function") {
      guvenli(CA_MODUL, () => ygYerlesimUygula(deger.yerlesim, false))();
    } else {
      if (typeof ygBolmeZdSec === "function" && Array.isArray(deger.yerlesim.zd)) {
        if (deger.yerlesim.zd[0]) guvenli(CA_MODUL, () => ygBolmeZdSec(0, deger.yerlesim.zd[0]))();
        if (deger.yerlesim.zd[1]) guvenli(CA_MODUL, () => ygBolmeZdSec(1, deger.yerlesim.zd[1]))();
      }
      if (typeof ygDuzenSec === "function" && deger.yerlesim.duzen) {
        guvenli(CA_MODUL, () => ygDuzenSec(deger.yerlesim.duzen))();
      }
    }
  }

  if (deger.panel) {
    if (typeof sagGenislikYaz === "function" && Number.isFinite(deger.panel.genislik)) {
      guvenli(CA_MODUL, () => sagGenislikYaz(deger.panel.genislik, false))();
      ayar.sagGenislik = deger.panel.genislik;
    }
    if (typeof sagSekmeSec === "function" && deger.panel.sekme) {
      const sekmeVar = !!document.querySelector(`#sag-sekmeler [data-bolum="${CSS.escape(deger.panel.sekme)}"]`);
      if (sekmeVar) {
        ayar.sagSekme = deger.panel.sekme;
        guvenli(CA_MODUL, () => {
          if (typeof simgeSeritYaz === "function") simgeSeritYaz();
          olay.yay("sagPanel");
        })();
      }
    }
    if (typeof sagSutun === "function" && typeof deger.panel.acik === "boolean") {
      ayar.sagSutun = deger.panel.acik;
      guvenli(CA_MODUL, () => sagSutun(deger.panel.acik, false))();
    }
    ayar.panelYan = deger.panel.yan === "sol" ? "sol" : "sag";
    if (typeof sagYanYaz === "function") guvenli(CA_MODUL, sagYanYaz)();
  }

  ayarKaydet();
}

let caOnceki = null;
let caSonUygulanan = null;

const calismaAlani = {
  sinir: CA_SINIR,
  jsonDogrula: caJsonDogrula,
  mevcutOku: caMevcutOku,
  oncekiVar: () => !!caOnceki,

  listele() {
    if (!Array.isArray(ayar.calismaAlani)) return [];
    const out = [];
    for (const oge of ayar.calismaAlani) {
      const k = caDogrulaKayit(oge);
      if (k) out.push(k);
      if (out.length >= CA_SINIR) break;
    }
    return out;
  },

  kaydet(ad, { ustuneYaz = false } = {}) {
    const temiz = String(ad ?? "").trim().slice(0, CA_AD_SINIRI);
    if (!temiz) return { ok: false, hata: "Bir ad yaz." };
    const liste = calismaAlani.listele();
    const idx = liste.findIndex((k) => caAyniAd(k.ad, temiz));
    if (idx >= 0 && !ustuneYaz) return { ok: false, var: liste[idx].ad };
    if (idx < 0 && liste.length >= CA_SINIR) {
      return { ok: false, hata: `En çok ${CA_SINIR} çalışma alanı kaydedilebilir.` };
    }
    const kayit = { ad: idx >= 0 ? liste[idx].ad : temiz, deger: caMevcutOku() };
    if (idx >= 0) liste[idx] = kayit;
    else liste.push(kayit);
    ayar.calismaAlani = liste;
    ayarKaydet();
    caSonUygulanan = kayit.ad;
    return { ok: true, kayit };
  },

  ustuneYaz(ad) {
    const liste = calismaAlani.listele();
    const idx = liste.findIndex((k) => caAyniAd(k.ad, ad));
    if (idx < 0) return { ok: false, hata: "Çalışma alanı bulunamadı." };
    liste[idx] = { ad: liste[idx].ad, deger: caMevcutOku() };
    ayar.calismaAlani = liste;
    ayarKaydet();
    caBildir(`Çalışma alanı güncellendi: ${liste[idx].ad}`, "success");
    return { ok: true, kayit: liste[idx] };
  },

  uygula(ad) {
    const liste = calismaAlani.listele();
    const kayit = liste.find((k) => caAyniAd(k.ad, ad));
    if (!kayit) return false;
    caOnceki = {
      deger: caMevcutOku(),
      grafikRenk: ayar.grafikRenk !== undefined ? caKopya(ayar.grafikRenk) : undefined,
    };
    caDegerUygula(kayit.deger);
    caSonUygulanan = kayit.ad;
    caBildir(`Çalışma alanı uygulandı: ${kayit.ad}`, "success");
    return true;
  },

  oncekiyeDon() {
    if (!caOnceki) return false;
    const { deger: hedef, grafikRenk } = caOnceki;
    caOnceki = null;
    caSonUygulanan = null;
    caDegerUygula(hedef, grafikRenk);
    caBildir("Önceki düzene dönüldü.", "info");
    return true;
  },

  yenidenAdlandir(eskiAd, yeniAd) {
    const temiz = String(yeniAd ?? "").trim().slice(0, CA_AD_SINIRI);
    if (!temiz) return { ok: false, hata: "Ad boş olamaz." };
    const liste = calismaAlani.listele();
    const idx = liste.findIndex((k) => caAyniAd(k.ad, eskiAd));
    if (idx < 0) return { ok: false, hata: "Çalışma alanı bulunamadı." };
    const cakisma = liste.findIndex((k, i) => i !== idx && caAyniAd(k.ad, temiz));
    if (cakisma >= 0) return { ok: false, hata: `“${liste[cakisma].ad}” zaten var.` };
    const onceki = liste[idx].ad;
    liste[idx] = { ad: temiz, deger: liste[idx].deger };
    ayar.calismaAlani = liste;
    ayarKaydet();
    if (caSonUygulanan && caAyniAd(caSonUygulanan, onceki)) caSonUygulanan = temiz;
    return { ok: true, ad: temiz };
  },

  sil(ad) {
    const liste = calismaAlani.listele();
    const yeni = liste.filter((k) => !caAyniAd(k.ad, ad));
    if (yeni.length === liste.length) return false;
    ayar.calismaAlani = yeni;
    ayarKaydet();
    if (caSonUygulanan && caAyniAd(caSonUygulanan, ad)) caSonUygulanan = null;
    return true;
  },

  disaAktar() {
    const alanlar = calismaAlani.listele();
    const paket = {
      tur: CA_TUR,
      surum: CA_SURUM,
      tarih: new Date().toISOString(),
      alanlar,
    };
    const bugun = new Date();
    const iki = (n) => String(n).padStart(2, "0");
    const dosyaAdi = `calisma-alanlari-${bugun.getFullYear()}-${iki(bugun.getMonth() + 1)}-${iki(bugun.getDate())}.json`;
    const blob = new Blob([JSON.stringify(paket, null, 2)], { type: "application/json;charset=utf-8" });
    const adres = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = adres;
    a.download = dosyaAdi;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(guvenli(CA_MODUL, () => URL.revokeObjectURL(adres)), 10000);
    caBildir(`Çalışma alanları indirildi (${alanlar.length}).`, "success");
    return paket;
  },

  iceAktar(girdi) {
    const dogru = caJsonDogrula(girdi);
    if (!dogru.gecerli) {
      caBildir(dogru.hata, "error");
      return { ok: false, hata: dogru.hata };
    }
    const liste = calismaAlani.listele();
    let eklenen = 0, guncellenen = 0, sinirAsan = 0;
    for (const kayit of dogru.alanlar) {
      const idx = liste.findIndex((k) => caAyniAd(k.ad, kayit.ad));
      if (idx >= 0) {
        liste[idx] = { ad: kayit.ad, deger: kayit.deger };
        guncellenen++;
      } else if (liste.length < CA_SINIR) {
        liste.push(kayit);
        eklenen++;
      } else {
        sinirAsan++;
      }
    }
    const oncekiVardi = Object.prototype.hasOwnProperty.call(ayar, "calismaAlani");
    const oncekiListe = ayar.calismaAlani;
    ayar.calismaAlani = liste;
    if (!ayarKaydet()) {
      if (oncekiVardi) ayar.calismaAlani = oncekiListe;
      else delete ayar.calismaAlani;
      const hata = "Kaydedilemedi: tarayıcı deposu dolu ya da kapalı.";
      caBildir(hata, "error");
      return { ok: false, hata };
    }
    const parcalar = [];
    if (eklenen) parcalar.push(`${eklenen} eklendi`);
    if (guncellenen) parcalar.push(`${guncellenen} güncellendi`);
    if (dogru.atlanan) parcalar.push(`${dogru.atlanan} geçersiz atlandı`);
    if (sinirAsan) parcalar.push(`${sinirAsan} sınır (${CA_SINIR}) nedeniyle alınmadı`);
    caBildir(`Çalışma alanları içe aktarıldı: ${parcalar.join(", ")}.`, sinirAsan || dogru.atlanan ? "warning" : "success");
    return { ok: true, eklenen, guncellenen, atlanan: dogru.atlanan, sinirAsan };
  },
};

// ─── Arayüz (#ust-araclar düğmesi ve açılır menü) ────────────────────────────
const caUi = {
  dugme: null,
  menu: null,
  yedekMenu: null,
  mod: null,       // null | "adlandir" | "sil" | "ustune"
  hedef: null,     // düzenlenen / silinen / üstüne yazılacak ad
  hata: "",
  taslakAd: "",
};

function caMenuKapat() {
  if (typeof acilirKutu !== "undefined" && acilirKutu.capa === caUi.dugme) {
    acilirKutu.kapat();
  } else if (caUi.yedekMenu) {
    caUi.yedekMenu.remove();
    caUi.yedekMenu = null;
    caUi.dugme?.setAttribute("aria-expanded", "false");
  }
}

function caMenuCiz(odakSecici) {
  const kok = caUi.menu;
  if (!kok) return;
  const liste = calismaAlani.listele();
  const oncekiVar = calismaAlani.oncekiVar();

  const satirlarHtml = liste.length ? liste.map((k) => {
    const ad = k.ad;
    const kacisAd = kacis(ad);
    if (caUi.mod === "sil" && caUi.hedef === ad) {
      return `<div class="ca-onay" data-ca-ad="${kacisAd}">
        <span class="ca-onay-yazi">“${kacisAd}” silinsin mi?</span>
        <div class="ca-onay-dugmeler">
          <button type="button" class="dugme ca-tehlike" data-ca-onay="evet" data-ca-ad="${kacisAd}">Sil</button>
          <button type="button" class="dugme" data-ca-onay="vazgec">Vazgeç</button>
        </div>
      </div>`;
    }
    if (caUi.mod === "adlandir" && caUi.hedef === ad) {
      return `<div class="ca-adlandir" data-ca-ad="${kacisAd}">
        <input type="text" class="girdi ca-ad-girdi${caUi.hata ? " hatali" : ""}" maxlength="${CA_AD_SINIRI}" value="${kacis(caUi.taslakAd || ad)}" aria-label="Yeni çalışma alanı adı" autocomplete="off" spellcheck="false">
        <button type="button" class="dugme birincil" data-ca-adlandir="kaydet" data-ca-ad="${kacisAd}">Kaydet</button>
        <button type="button" class="dugme" data-ca-adlandir="vazgec">İptal</button>
      </div>`;
    }
    const secili = caSonUygulanan && caAyniAd(caSonUygulanan, ad);
    return `<div class="ca-satir${secili ? " secili" : ""}" data-ca-ad="${kacisAd}">
      <button type="button" class="ca-uygula" data-ca-uygula="${kacisAd}" title="${kacisAd} düzenini uygula">
        <span class="ca-uygula-ad">${kacisAd}</span>
      </button>
      <div class="ca-islemler">
        <button type="button" class="ca-ikon-d" data-ca-islem="ustune" data-ca-ad="${kacisAd}" title="Üstüne yaz" aria-label="${kacisAd}: üstüne yaz">${CA_IKON.ustune}</button>
        <button type="button" class="ca-ikon-d" data-ca-islem="adlandir" data-ca-ad="${kacisAd}" title="Yeniden adlandır" aria-label="${kacisAd}: yeniden adlandır">${CA_IKON.adlandir}</button>
        <button type="button" class="ca-ikon-d ca-sil-d" data-ca-islem="sil" data-ca-ad="${kacisAd}" title="Sil" aria-label="${kacisAd}: sil">${CA_IKON.sil}</button>
      </div>
    </div>`;
  }).join("") : `<p class="ca-bos">Kayıtlı çalışma alanı yok.</p>`;

  const ustuneHtml = caUi.mod === "ustune" && caUi.hedef
    ? `<div class="ca-onay ca-ustune-onay">
        <span class="ca-onay-yazi">“${kacis(caUi.hedef)}” zaten var. Üstüne yazılsın mı?</span>
        <div class="ca-onay-dugmeler">
          <button type="button" class="dugme birincil" data-ca-ustune-onay="evet">Üstüne yaz</button>
          <button type="button" class="dugme" data-ca-ustune-onay="vazgec">Vazgeç</button>
        </div>
      </div>`
    : "";

  kok.innerHTML = `<div class="ca-bas">
      <span class="ca-baslik">Çalışma alanları</span>
      <span class="ca-sayac sayi" aria-label="${liste.length} / ${CA_SINIR}">${liste.length}/${CA_SINIR}</span>
    </div>
    ${oncekiVar ? `<button type="button" id="ca-geri-al" class="ca-geri-al" data-ca="geri-al">${CA_IKON.geri}<span>Önceki düzene dön</span></button>` : ""}
    <div class="ca-liste" role="list">${satirlarHtml}</div>
    <div class="ca-ayrac"></div>
    ${ustuneHtml}
    <div class="ca-form">
      <input id="ca-yeni-ad" type="text" class="girdi ca-yeni-ad${caUi.hata && caUi.mod !== "adlandir" ? " hatali" : ""}" maxlength="${CA_AD_SINIRI}" value="${kacis(caUi.mod === "ustune" ? caUi.hedef || "" : "")}" placeholder="Yeni çalışma alanı adı" aria-label="Yeni çalışma alanı adı" autocomplete="off" spellcheck="false">
      <button id="ca-kaydet-dugme" type="button" class="dugme birincil">Kaydet</button>
    </div>
    ${caUi.hata ? `<p class="ca-hata" role="alert">${kacis(caUi.hata)}</p>` : ""}
    <div class="ca-ayrac"></div>
    <div class="ca-alt">
      <button id="ca-disa-aktar" type="button" class="ca-alt-d">${CA_IKON.disa}<span>Dışa aktar</span></button>
      <button id="ca-ice-aktar" type="button" class="ca-alt-d">${CA_IKON.ice}<span>İçe aktar</span></button>
      <input id="ca-dosya" type="file" accept=".json,application/json" hidden>
    </div>`;

  if (odakSecici) {
    const hedef = kok.querySelector(odakSecici);
    if (hedef) {
      hedef.focus({ preventScroll: true });
      if (typeof hedef.select === "function" && hedef.tagName === "INPUT") hedef.select();
    }
  }
}

function caKaydetTetikle() {
  const girdi = caUi.menu?.querySelector("#ca-yeni-ad");
  const ad = girdi ? girdi.value.trim() : "";
  const sonuc = calismaAlani.kaydet(ad);
  if (sonuc.ok) {
    caUi.mod = null;
    caUi.hedef = null;
    caUi.hata = "";
    caMenuCiz("#ca-yeni-ad");
    caBildir(`Çalışma alanı kaydedildi: ${sonuc.kayit.ad}`, "success");
    return;
  }
  if (sonuc.var) {
    caUi.mod = "ustune";
    caUi.hedef = sonuc.var;
    caUi.hata = "";
    caMenuCiz('[data-ca-ustune-onay="evet"]');
    return;
  }
  caUi.hata = sonuc.hata || "Kaydedilemedi.";
  caMenuCiz("#ca-yeni-ad");
}

function caAdlandirKaydet() {
  const girdi = caUi.menu?.querySelector(".ca-ad-girdi");
  if (!girdi || !caUi.hedef) return;
  caUi.taslakAd = girdi.value;
  const sonuc = calismaAlani.yenidenAdlandir(caUi.hedef, girdi.value);
  if (!sonuc.ok) {
    caUi.hata = sonuc.hata || "Yeniden adlandırılamadı.";
    caMenuCiz(".ca-ad-girdi");
    return;
  }
  caUi.mod = null;
  caUi.hedef = null;
  caUi.hata = "";
  caUi.taslakAd = "";
  caMenuCiz(`[data-ca-uygula="${CSS.escape(sonuc.ad)}"]`);
}

function caMenuOlustur() {
  const kok = document.createElement("div");
  kok.id = "calisma-alani-menu";
  kok.className = "ca-menu";
  caUi.menu = kok;
  caUi.mod = null;
  caUi.hedef = null;
  caUi.hata = "";
  caUi.taslakAd = "";
  caMenuCiz();

  dinle(kok, "click", (e) => {
    if (e.target.closest("#ca-geri-al")) {
      calismaAlani.oncekiyeDon();
      caMenuKapat();
      return;
    }
    if (e.target.closest("#ca-kaydet-dugme")) return caKaydetTetikle();
    if (e.target.closest("#ca-disa-aktar")) {
      calismaAlani.disaAktar();
      return;
    }
    if (e.target.closest("#ca-ice-aktar")) {
      kok.querySelector("#ca-dosya")?.click();
      return;
    }
    const ustuneOnay = e.target.closest("[data-ca-ustune-onay]");
    if (ustuneOnay) {
      if (ustuneOnay.dataset.caUstuneOnay === "evet" && caUi.hedef) {
        calismaAlani.kaydet(caUi.hedef, { ustuneYaz: true });
        caBildir(`Çalışma alanı güncellendi: ${caUi.hedef}`, "success");
      }
      caUi.mod = null;
      caUi.hedef = null;
      caUi.hata = "";
      caMenuCiz("#ca-yeni-ad");
      return;
    }
    const silOnay = e.target.closest("[data-ca-onay]");
    if (silOnay) {
      if (silOnay.dataset.caOnay === "evet" && caUi.hedef) calismaAlani.sil(caUi.hedef);
      caUi.mod = null;
      caUi.hedef = null;
      caUi.hata = "";
      caMenuCiz("#ca-yeni-ad");
      return;
    }
    const adlandirDugme = e.target.closest("[data-ca-adlandir]");
    if (adlandirDugme) {
      if (adlandirDugme.dataset.caAdlandir === "kaydet") return caAdlandirKaydet();
      caUi.mod = null;
      caUi.hedef = null;
      caUi.hata = "";
      caUi.taslakAd = "";
      caMenuCiz("#ca-yeni-ad");
      return;
    }
    const islem = e.target.closest("[data-ca-islem]");
    if (islem) {
      const ad = islem.dataset.caAd;
      const tur = islem.dataset.caIslem;
      if (tur === "ustune") {
        calismaAlani.ustuneYaz(ad);
        caMenuCiz(`[data-ca-uygula="${CSS.escape(ad)}"]`);
      } else if (tur === "adlandir") {
        caUi.mod = "adlandir";
        caUi.hedef = ad;
        caUi.taslakAd = ad;
        caUi.hata = "";
        caMenuCiz(".ca-ad-girdi");
      } else if (tur === "sil") {
        caUi.mod = "sil";
        caUi.hedef = ad;
        caUi.hata = "";
        caMenuCiz('[data-ca-onay="evet"]');
      }
      return;
    }
    const uygula = e.target.closest("[data-ca-uygula]");
    if (uygula) {
      calismaAlani.uygula(uygula.dataset.caUygula);
      caMenuKapat();
    }
  }, CA_MODUL);

  dinle(kok, "keydown", (e) => {
    if (e.target.matches?.(".ca-ad-girdi")) {
      if (e.key === "Enter") { e.preventDefault(); caAdlandirKaydet(); }
      else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        caUi.mod = null;
        caUi.hedef = null;
        caUi.hata = "";
        caUi.taslakAd = "";
        caMenuCiz("#ca-yeni-ad");
      }
      return;
    }
    if (e.target.matches?.("#ca-yeni-ad") && e.key === "Enter") {
      e.preventDefault();
      caKaydetTetikle();
    }
  }, CA_MODUL);

  dinle(kok, "input", (e) => {
    if (e.target.matches?.("#ca-yeni-ad") && caUi.hata) {
      caUi.hata = "";
      e.target.classList.remove("hatali");
      kok.querySelector(".ca-hata")?.remove();
    }
  }, CA_MODUL);

  dinle(kok, "change", (e) => {
    if (!e.target.matches?.("#ca-dosya")) return;
    const dosya = e.target.files?.[0];
    e.target.value = "";
    if (!dosya) return;
    if (dosya.size > CA_DOSYA_SINIRI) {
      caBildir("Dosya çok büyük (en çok 256 KB).", "error");
      return;
    }
    Promise.resolve(dosya.text())
      .then((metin) => {
        calismaAlani.iceAktar(metin);
        caUi.mod = null;
        caUi.hedef = null;
        caUi.hata = "";
        caMenuCiz();
      })
      .catch(() => caBildir("Seçilen dosya okunamadı.", "error"));
  }, CA_MODUL);

  return kok;
}

function caDugmeTikla() {
  const b = caUi.dugme;
  if (!b) return;
  if (typeof acilirKutu !== "undefined") {
    const acildi = acilirKutu.ac(b, caMenuOlustur(), {
      hiza: "sag",
      yon: "alt",
      sinif: "ca-acilir",
      etiket: "Çalışma alanları",
      kapaninca: () => {
        b.setAttribute("aria-expanded", "false");
        caUi.menu = null;
        caUi.mod = null;
        caUi.hedef = null;
        caUi.hata = "";
      },
    });
    b.setAttribute("aria-expanded", String(!!acildi));
    return;
  }
  if (caUi.yedekMenu) { caMenuKapat(); return; }
  const m = caMenuOlustur();
  const r = b.getBoundingClientRect();
  m.style.cssText = `position:fixed;top:${r.bottom + 4}px;right:${Math.max(4, innerWidth - r.right)}px;z-index:45;`;
  document.body.appendChild(m);
  caUi.yedekMenu = m;
  b.setAttribute("aria-expanded", "true");
}

// Satır içi adlandırma varken Esc önce adlandırmayı iptal eder (acilirKutu'yu kapatmaz).
dinle(window, "keydown", (e) => {
  if (e.key !== "Escape" || !caUi.menu || caUi.mod !== "adlandir") return;
  e.preventDefault();
  e.stopImmediatePropagation();
  caUi.mod = null;
  caUi.hedef = null;
  caUi.hata = "";
  caUi.taslakAd = "";
  caMenuCiz("#ca-yeni-ad");
}, CA_MODUL, true);

const caUstAraclar = $("#ust-araclar");
if (caUstAraclar && !$("#calisma-alani-dugme")) {
  caUstAraclar.insertAdjacentHTML(
    "beforeend",
    `<button type="button" id="calisma-alani-dugme" class="d kare" aria-haspopup="dialog" aria-expanded="false" data-ipucu="Çalışma alanı" data-ek="Görünüm, gösterge, yerleşim ve panel düzenini kaydet" aria-label="Çalışma alanı">` +
    `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${CA_IKON.ana}</svg></button>`,
  );
  caUi.dugme = $("#calisma-alani-dugme");
  dinle(caUi.dugme, "click", caDugmeTikla, CA_MODUL);
}

modulHazir("calisma-alani");
