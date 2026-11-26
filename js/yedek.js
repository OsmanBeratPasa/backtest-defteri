"use strict";

// Bütün verinin yedeği (Tur 10): Replay, Defter ve Günlük sayfalarının tüm localStorage verilerini
// ve Günlük'ün IndexedDB resimlerini ("gunluk.resimler") tek bir JSON dosyasına aktarır ve geri yükler.
// Üç sayfada da yüklenir; Defter'de js/cekirdek.js olmadığı için modulHazir, guvenli ve dinle korunur.

const YD_TUR = "backtest-defteri-yedek";
const YD_SURUM = 1;
const YD_ANAHTARLAR = [
  "backtest-defteri-v1",
  "backtest-replay-cizimler",
  "backtest-replay-ayar",
  "backtest-replay-konum",
  "backtest-replay-oturum",
  "backtest-replay-cizimler-bozuk",
  "backtest-defter-ayar",
  "gunluk.veri",
  "gunluk.ayar",
  "gunluk.bozuk",
];
const YD_ONEKLER = ["backtest-", "gunluk."];
const YD_YASAK_ANAHTAR = new Set(["__proto__", "constructor", "prototype"]);
const YD_RESIM_DB = "gunluk.resimler";
const YD_RESIM_DEPO = "resimler";
const YD_SAYI_BICIMI = new Intl.NumberFormat("tr-TR");

const YD_IKON_DISA = '<path d="M10 3.5v8.5m-3.5-3.5L10 12l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 13.5v2a1 1 0 001 1h10a1 1 0 001-1v-2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
const YD_IKON_ICE = '<path d="M10 12V3.5M6.5 7L10 3.5 13.5 7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 13.5v2a1 1 0 001 1h10a1 1 0 001-1v-2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';

const ydSayi = (n) => YD_SAYI_BICIMI.format(Number(n) || 0);
const ydDuzNesneMi = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ydOnekliMi = (ad) => YD_ONEKLER.some((o) => ad.startsWith(o));

function ydBildir(mesaj, tur = "success") {
  if (typeof bildir === "function") return bildir(mesaj, tur);
  console.warn(`[yedek:${tur}] ${mesaj}`);
}

const ydKoru = (f) => (typeof guvenli === "function" ? guvenli("yedek", f) : f);

function ydDinle(el, tur, f) {
  if (!el) return () => {};
  if (typeof dinle === "function") return dinle(el, tur, f, "yedek");
  el.addEventListener(tur, f);
  return () => el.removeEventListener(tur, f);
}

// ─── Saf işlevler (tarayıcısız da test edilebilir) ────────────────────────────
function ydDosyaAdi(simdi = new Date()) {
  const iki = (n) => String(n).padStart(2, "0");
  const z = `${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}-${iki(simdi.getHours())}-${iki(simdi.getMinutes())}`;
  return `backtest-defteri-yedek-${z}.json`;
}

// Bilinen bütün anahtarlar + "backtest-" veya "gunluk." ile başlayan diğer anahtarlar; değerler ham metin.
function ydDepoTopla(kaynak = typeof localStorage !== "undefined" ? localStorage : null) {
  const sonuc = {};
  if (!kaynak) return sonuc;
  const adaylar = new Set(YD_ANAHTARLAR);
  if (typeof kaynak.length === "number" && typeof kaynak.key === "function") {
    for (let k = 0; k < kaynak.length; k++) {
      const ad = kaynak.key(k);
      if (typeof ad === "string" && ydOnekliMi(ad)) adaylar.add(ad);
    }
  } else if (ydDuzNesneMi(kaynak._v)) {
    for (const ad of Object.keys(kaynak._v)) {
      if (ydOnekliMi(ad)) adaylar.add(ad);
    }
  } else if (typeof kaynak.getItem !== "function" && ydDuzNesneMi(kaynak)) {
    for (const ad of Object.keys(kaynak)) {
      if (ydOnekliMi(ad)) adaylar.add(ad);
    }
  }
  for (const ad of adaylar) {
    if (YD_YASAK_ANAHTAR.has(ad)) continue;
    let deger = null;
    try {
      deger = typeof kaynak.getItem === "function" ? kaynak.getItem(ad) : (Object.prototype.hasOwnProperty.call(kaynak, ad) ? kaynak[ad] : null);
    } catch {
      deger = null;
    }
    if (typeof deger === "string") sonuc[ad] = deger;
  }
  return sonuc;
}

function ydNesneOlustur(depo, resimler = [], simdi = new Date()) {
  const temizDepo = {};
  if (ydDuzNesneMi(depo)) {
    for (const [k, v] of Object.entries(depo)) {
      if (!YD_YASAK_ANAHTAR.has(k) && typeof v === "string") temizDepo[k] = v;
    }
  }
  return {
    tur: YD_TUR,
    surum: YD_SURUM,
    tarih: simdi.toISOString(),
    depo: temizDepo,
    resimler: Array.isArray(resimler) ? resimler : [],
  };
}

function ydDogrula(girdi) {
  let nesne = girdi;
  if (typeof girdi === "string") {
    try { nesne = JSON.parse(girdi); }
    catch { return { gecerli: false, hata: "Dosya okunamadı: geçerli bir JSON değil." }; }
  }
  if (!ydDuzNesneMi(nesne)) return { gecerli: false, hata: "Geçersiz yedek dosyası: nesne bekleniyordu." };
  if (nesne.tur !== YD_TUR) return { gecerli: false, hata: "Bu dosya bir Backtest Defteri tam yedeği değil." };
  if (!Number.isInteger(nesne.surum) || nesne.surum < 1) return { gecerli: false, hata: "Yedek sürümü geçersiz." };
  if (nesne.surum > YD_SURUM) return { gecerli: false, hata: `Bu yedek daha yeni bir sürümle (sürüm ${nesne.surum}) oluşturulmuş.` };
  if (!ydDuzNesneMi(nesne.depo)) return { gecerli: false, hata: "Yedek içindeki depo alanı eksik veya bozuk." };
  for (const [k, v] of Object.entries(nesne.depo)) {
    if (typeof v !== "string") return { gecerli: false, hata: `Depo anahtarı metin değil: ${k}.` };
  }
  let resimler = [];
  if (nesne.resimler !== undefined) {
    if (!Array.isArray(nesne.resimler)) return { gecerli: false, hata: "Yedek içindeki resimler listesi geçersiz." };
    for (let k = 0; k < nesne.resimler.length; k++) {
      const r = nesne.resimler[k];
      if (!ydDuzNesneMi(r) || typeof r.id !== "string" || !r.id || typeof r.veri !== "string" || !r.veri.startsWith("data:")) {
        return { gecerli: false, hata: `Yedekteki ${k + 1}. resim kaydı geçersiz.` };
      }
    }
    resimler = nesne.resimler;
  }
  return {
    gecerli: true,
    veri: {
      tur: nesne.tur,
      surum: nesne.surum,
      tarih: typeof nesne.tarih === "string" ? nesne.tarih : null,
      depo: nesne.depo,
      resimler,
    },
  };
}

function ydJsonDene(metin) {
  if (typeof metin !== "string" || !metin) return null;
  try { return JSON.parse(metin); } catch { return null; }
}

function ydOzet(veri) {
  const depo = ydDuzNesneMi(veri?.depo) ? veri.depo : {};
  let cizim = 0;
  const cizimVeri = ydJsonDene(depo["backtest-replay-cizimler"]);
  if (ydDuzNesneMi(cizimVeri)) {
    for (const liste of Object.values(cizimVeri)) {
      if (Array.isArray(liste)) cizim += liste.length;
    }
  }
  const defterVeri = ydJsonDene(depo["backtest-defteri-v1"]);
  const islem = Array.isArray(defterVeri?.islemler) ? defterVeri.islemler.length : 0;
  const strateji = Array.isArray(defterVeri?.stratejiler) ? defterVeri.stratejiler.length : 0;

  const gunlukVeri = ydJsonDene(depo["gunluk.veri"]);
  const gunlukIslem = Array.isArray(gunlukVeri?.islemler) ? gunlukVeri.islemler.length : 0;
  const gunlukNot = ydDuzNesneMi(gunlukVeri?.gunNotlari) ? Object.keys(gunlukVeri.gunNotlari).length : 0;
  const gunlukHafta = ydDuzNesneMi(gunlukVeri?.haftalar) ? Object.keys(gunlukVeri.haftalar).length : 0;
  const gunluk = gunlukIslem + gunlukNot + gunlukHafta;

  const resim = Array.isArray(veri?.resimler) ? veri.resimler.length : 0;
  const anahtar = Object.keys(depo).length;
  const tarih = typeof veri?.tarih === "string" ? veri.tarih : null;
  return { tarih, cizim, islem, strateji, gunluk, gunlukIslem, gunlukNot, gunlukHafta, resim, anahtar };
}

function ydOzetMetni(ozet) {
  const satirlar = ["Yedek özeti:"];
  if (ozet.tarih) {
    const t = new Date(ozet.tarih);
    const yazi = Number.isNaN(t.getTime()) ? ozet.tarih : t.toLocaleString("tr-TR");
    satirlar.push(`• Tarih: ${yazi}`);
  }
  satirlar.push(`• Çizim sayısı: ${ydSayi(ozet.cizim)}`);
  satirlar.push(`• Defter: ${ydSayi(ozet.islem)} işlem, ${ydSayi(ozet.strateji)} strateji`);
  satirlar.push(`• Günlük kaydı: ${ydSayi(ozet.gunluk)} (${ydSayi(ozet.gunlukIslem)} işlem, ${ydSayi(ozet.gunlukNot)} gün notu, ${ydSayi(ozet.gunlukHafta)} hafta)`);
  satirlar.push(`• Resim sayısı: ${ydSayi(ozet.resim)}`);
  satirlar.push(`• Depo anahtarı: ${ydSayi(ozet.anahtar)}`);
  satirlar.push("");
  satirlar.push("Onaylarsan önce mevcut verilerinin yedeği indirilecek, sonra bu yedek geri yüklenecek ve sayfa yenilenecek.");
  return satirlar.join("\n");
}

// ─── IndexedDB (gunluk.resimler / resimler) ──────────────────────────────────
function ydBlobDataUrl(blob) {
  return new Promise((coz, reddet) => {
    const r = new FileReader();
    r.onload = () => coz(r.result);
    r.onerror = () => reddet(new Error("Resim okunamadı."));
    r.readAsDataURL(blob);
  });
}

function ydDataUrlBlob(adres, yedekTur) {
  const i = String(adres).indexOf(",");
  const bas = i >= 0 ? adres.slice(0, i) : "";
  const govde = i >= 0 ? adres.slice(i + 1) : "";
  const eslesme = /^data:([^;,]+)?(;base64)?$/i.exec(bas);
  const tur = eslesme?.[1] || yedekTur || "image/png";
  if (eslesme && !eslesme[2]) {
    return new Blob([decodeURIComponent(govde)], { type: tur });
  }
  const ikili = atob(govde);
  const b = new Uint8Array(ikili.length);
  for (let k = 0; k < ikili.length; k++) b[k] = ikili.charCodeAt(k);
  return new Blob([b], { type: tur });
}

async function ydResimleriOku() {
  if (typeof indexedDB === "undefined") return [];
  if (typeof indexedDB.databases === "function") {
    const liste = await indexedDB.databases().catch(() => null);
    if (Array.isArray(liste) && !liste.some((d) => d.name === YD_RESIM_DB)) return [];
  }
  let yukseltildi = false;
  let db = null;
  try {
    db = await new Promise((coz, reddet) => {
      let istek;
      try { istek = indexedDB.open(YD_RESIM_DB); }
      catch { reddet(new Error("Resim veritabanı açılamadı.")); return; }
      istek.onupgradeneeded = () => {
        yukseltildi = true;
        try { istek.transaction?.abort(); } catch { /* veritabanı yoksa boş oluşturma */ }
      };
      istek.onsuccess = () => coz(istek.result);
      istek.onerror = () => {
        if (yukseltildi) coz(null);
        else reddet(istek.error || new Error("Resim veritabanı açılamadı."));
      };
      istek.onblocked = () => reddet(new Error("Resim veritabanı başka bir sekmede kilitli."));
    });
    if (!db || !db.objectStoreNames.contains(YD_RESIM_DEPO)) return [];
    const kayitlar = await new Promise((coz, reddet) => {
      const tx = db.transaction(YD_RESIM_DEPO, "readonly");
      const req = tx.objectStore(YD_RESIM_DEPO).getAll();
      req.onsuccess = () => coz(req.result || []);
      req.onerror = () => reddet(req.error || new Error("Resimler okunamadı."));
      tx.onabort = () => reddet(tx.error || new Error("Resim okuma işlemi iptal edildi."));
    });
    const sonuc = [];
    for (const r of kayitlar) {
      if (!r || !r.id || !r.blob) continue;
      sonuc.push({
        id: r.id,
        tur: r.tur || r.blob.type || "image/png",
        veri: await ydBlobDataUrl(r.blob),
        kucuk: r.kucuk ?? null,
        en: r.en ?? null,
        boy: r.boy ?? null,
        eklenme: r.eklenme ?? null,
      });
    }
    return sonuc;
  } finally {
    db?.close();
  }
}

async function ydResimleriYaz(resimler) {
  if (!Array.isArray(resimler) || !resimler.length || typeof indexedDB === "undefined") return 0;
  const db = await new Promise((coz, reddet) => {
    let istek;
    try { istek = indexedDB.open(YD_RESIM_DB, 1); }
    catch { reddet(new Error("Resim veritabanı açılamadı.")); return; }
    istek.onupgradeneeded = () => {
      const acilan = istek.result;
      if (!acilan.objectStoreNames.contains(YD_RESIM_DEPO)) {
        acilan.createObjectStore(YD_RESIM_DEPO, { keyPath: "id" });
      }
    };
    istek.onsuccess = () => coz(istek.result);
    istek.onerror = () => reddet(istek.error || new Error("Resim veritabanı açılamadı."));
    istek.onblocked = () => reddet(new Error("Resim veritabanı başka bir sekmede kilitli."));
  });
  try {
    const hazir = resimler.map((r) => {
      const blob = ydDataUrlBlob(r.veri, r.tur);
      return {
        id: r.id,
        tur: r.tur || blob.type || "image/png",
        blob,
        kucuk: typeof r.kucuk === "string" && r.kucuk.startsWith("data:image/") ? r.kucuk : null,
        en: r.en ?? null,
        boy: r.boy ?? null,
        eklenme: r.eklenme ?? Date.now(),
      };
    });
    await new Promise((coz, reddet) => {
      const tx = db.transaction(YD_RESIM_DEPO, "readwrite");
      const store = tx.objectStore(YD_RESIM_DEPO);
      for (const kayit of hazir) store.put(kayit);
      tx.oncomplete = () => coz();
      tx.onerror = () => reddet(tx.error || new Error("Resimler yazılamadı."));
      tx.onabort = () => reddet(tx.error || new Error("Resimler yazılamadı (depo dolu olabilir)."));
    });
    return hazir.length;
  } finally {
    db.close();
  }
}

// ─── Dışa aktarma ve geri yükleme ────────────────────────────────────────────
async function ydYedekHazirla(simdi = new Date(), kaynak = typeof localStorage !== "undefined" ? localStorage : null) {
  const depo = ydDepoTopla(kaynak);
  let resimler = [];
  try {
    resimler = await ydResimleriOku();
  } catch (e) {
    ydBildir(`Resimler yedeğe eklenemedi: ${e.message}`, "warning");
  }
  return ydNesneOlustur(depo, resimler, simdi);
}

function ydIndir(dosyaAdi, icerik) {
  const blob = new Blob([icerik], { type: "application/json;charset=utf-8" });
  const adres = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = adres;
  a.download = dosyaAdi;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(ydKoru(() => URL.revokeObjectURL(adres)), 10000);
}

async function ydDisaAktar() {
  try {
    const ad = ydDosyaAdi();
    const yedek = await ydYedekHazirla();
    ydIndir(ad, JSON.stringify(yedek));
    const anahtarSayisi = Object.keys(yedek.depo).length;
    ydBildir(`Tam yedek indirildi: ${ydSayi(anahtarSayisi)} anahtar, ${ydSayi(yedek.resimler.length)} resim.`, "success");
    return yedek;
  } catch (e) {
    ydBildir(`Yedek alınamadı: ${e.message}`, "error");
    return null;
  }
}

async function ydGeriYukle(girdi, secenek = {}) {
  const {
    onay = true,
    yedekle = true,
    yenile = false,
    depo = typeof localStorage !== "undefined" ? localStorage : null,
    resimYaz = true,
  } = secenek;

  const dogrulama = ydDogrula(girdi);
  if (!dogrulama.gecerli) {
    ydBildir(dogrulama.hata, "error");
    return { ok: false, hata: dogrulama.hata };
  }

  const ozet = ydOzet(dogrulama.veri);
  if (onay && typeof confirm === "function" && !confirm(ydOzetMetni(ozet))) {
    return { ok: false, iptal: true, ozet };
  }

  // Yazmadan önce mevcut verinin otomatik yedeğini indir.
  let oncekiYedek = null;
  if (yedekle) {
    try {
      const mevcutDepo = ydDepoTopla(depo);
      let mevcutResim = [];
      if (resimYaz) {
        try { mevcutResim = await ydResimleriOku(); } catch { mevcutResim = []; }
      }
      oncekiYedek = ydNesneOlustur(mevcutDepo, mevcutResim);
      ydIndir(ydDosyaAdi(), JSON.stringify(oncekiYedek));
    } catch (e) {
      const hata = `Mevcut verinin yedeği indirilemedi, işlem durduruldu: ${e.message}`;
      ydBildir(hata, "error");
      return { ok: false, hata };
    }
  }

  // Yedekteki anahtarları yaz; yedekte olmayan mevcut anahtarlara dokunma.
  let yazilanAnahtar = 0;
  try {
    for (const [k, v] of Object.entries(dogrulama.veri.depo)) {
      if (YD_YASAK_ANAHTAR.has(k)) continue;
      if (typeof depo?.setItem === "function") depo.setItem(k, v);
      else if (depo) depo[k] = v;
      yazilanAnahtar++;
    }
  } catch {
    const hata = "Geri yükleme tamamlanamadı: tarayıcı deposu dolu veya kapalı.";
    ydBildir(hata, "error");
    return { ok: false, hata, ozet, yazilanAnahtar, oncekiYedek };
  }

  let yazilanResim = 0;
  let resimHatasi = null;
  if (resimYaz && dogrulama.veri.resimler.length > 0) {
    try {
      yazilanResim = await ydResimleriYaz(dogrulama.veri.resimler);
    } catch (e) {
      resimHatasi = e.message;
      ydBildir(`Veriler yüklendi ancak resimler yazılamadı: ${e.message}`, "warning");
    }
  }

  if (!resimHatasi) {
    ydBildir(`Yedek geri yüklendi: ${ydSayi(yazilanAnahtar)} anahtar, ${ydSayi(yazilanResim)} resim.`, "success");
  }

  if (typeof yenile === "function") {
    yenile();
  } else if (yenile && typeof location !== "undefined" && typeof location.reload === "function") {
    setTimeout(ydKoru(() => location.reload()), 150);
  }

  return { ok: true, ozet, yazilanAnahtar, yazilanResim, oncekiYedek, resimHatasi };
}

async function ydDosyadanYukle(dosya) {
  if (!dosya) return null;
  let metin;
  try {
    metin = await dosya.text();
  } catch {
    const hata = "Seçilen dosya okunamadı.";
    ydBildir(hata, "error");
    return { ok: false, hata };
  }
  return ydGeriYukle(metin, { yenile: true });
}

// ─── Arayüz kurulumu (Replay, Defter, Günlük) ────────────────────────────────
function ydStilEkle() {
  if (document.querySelector("#yd-stil")) return;
  const s = document.createElement("style");
  s.id = "yd-stil";
  s.textContent =
    ".yd-ayrac{align-self:center;width:1px;height:16px;margin:0 4px 0 6px;background:var(--m-cizgi);flex:none}" +
    ".m-gezinme .yd-dugme{align-self:center;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;margin-left:2px;color:var(--m-yazi2);border-radius:var(--m-kose);flex:none}" +
    ".m-gezinme .yd-dugme:hover{color:var(--m-yazi);background:var(--m-hover)}" +
    ".m-gezinme .yd-dugme svg{width:17px;height:17px;display:block}";
  (document.head || document.documentElement).appendChild(s);
}

function ydDugmeHtml(id, sinif, ad, ikon, ipucuBaslik) {
  const baslikAttr = ipucuBaslik ? ` title="${ad}"` : "";
  return `<button type="button" id="${id}" class="${sinif}" data-ipucu="${ad}" aria-label="${ad}"${baslikAttr}>` +
    `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${ikon}</svg></button>`;
}

function ydArayuzKur() {
  if (typeof document === "undefined" || !document.querySelector) return;
  if (document.querySelector("#yd-yedekle")) return;

  const ustAraclar = document.querySelector("#ust-araclar");
  const gezinme = document.querySelector(".m-gezinme");
  if (!ustAraclar && !gezinme) return;

  if (ustAraclar) {
    ustAraclar.insertAdjacentHTML("beforeend",
      ydDugmeHtml("yd-yedekle", "d kare", "Bütün verileri yedekle", YD_IKON_DISA, false) +
      ydDugmeHtml("yd-geri-yukle", "d kare", "Yedeği geri yükle", YD_IKON_ICE, false));
  } else {
    ydStilEkle();
    const sinif = document.querySelector(".gn-nav")
      ? "gn-dugme gn-dugme-sade gn-dugme-ikon yd-dugme"
      : document.querySelector(".df-ust")
        ? "dg dg-sade yd-dugme"
        : "yd-dugme";
    gezinme.insertAdjacentHTML("beforeend",
      '<span class="yd-ayrac" aria-hidden="true"></span>' +
      ydDugmeHtml("yd-yedekle", sinif, "Bütün verileri yedekle", YD_IKON_DISA, true) +
      ydDugmeHtml("yd-geri-yukle", sinif, "Yedeği geri yükle", YD_IKON_ICE, true));
  }

  let girdi = document.querySelector("#yd-dosya");
  if (!girdi) {
    girdi = document.createElement("input");
    girdi.id = "yd-dosya";
    girdi.type = "file";
    girdi.accept = "application/json,.json";
    girdi.hidden = true;
    document.body.appendChild(girdi);
  }

  ydDinle(document.querySelector("#yd-yedekle"), "click", ydKoru(ydDisaAktar));
  ydDinle(document.querySelector("#yd-geri-yukle"), "click", ydKoru(() => {
    const d = document.querySelector("#yd-dosya");
    if (d) d.click();
  }));
  ydDinle(girdi, "change", ydKoru(async () => {
    const dosya = girdi.files?.[0];
    girdi.value = "";
    if (dosya) await ydDosyadanYukle(dosya);
  }));
}

ydArayuzKur();

if (typeof modulHazir === "function") modulHazir("yedek");
