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
const YD_ONCESI_DB = "backtest-defteri-yedek";
const YD_ONCESI_DEPO = "oncesi";
const YD_BEKLEYEN_DEPO = "bekleyen";
const YD_ONCESI_SINIR = 3;
const YD_BAYRAK = "yd-geri-yukleniyor";
const YD_BAYRAK_OMUR = 2 * 60 * 1000;
const YD_OTURUM_SINIR = 2 * 1024 * 1024;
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

function ydDinle(el, tur, f, secenek) {
  if (!el) return () => {};
  if (typeof dinle === "function") return dinle(el, tur, f, "yedek", secenek);
  el.addEventListener(tur, f, secenek);
  return () => el.removeEventListener(tur, f, secenek);
}

// ─── Saf işlevler (tarayıcısız da test edilebilir) ────────────────────────────
function ydDosyaAdi(simdi = new Date(), ek = "") {
  const iki = (n) => String(n).padStart(2, "0");
  const z = `${simdi.getFullYear()}-${iki(simdi.getMonth() + 1)}-${iki(simdi.getDate())}-${iki(simdi.getHours())}-${iki(simdi.getMinutes())}`;
  const sonek = ek ? `-${ek}` : "";
  return `backtest-defteri-yedek-${z}${sonek}.json`;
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
  const temizDepo = {};
  let atlananAnahtar = 0;
  for (const [k, v] of Object.entries(nesne.depo)) {
    if (typeof v !== "string") return { gecerli: false, hata: `Depo anahtarı metin değil: ${k}.` };
    if (YD_YASAK_ANAHTAR.has(k) || !ydOnekliMi(k)) {
      atlananAnahtar++;
      continue;
    }
    temizDepo[k] = v;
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
    atlananAnahtar,
    veri: {
      tur: nesne.tur,
      surum: nesne.surum,
      tarih: typeof nesne.tarih === "string" ? nesne.tarih : null,
      depo: temizDepo,
      resimler,
      atlananAnahtar,
    },
  };
}

function ydJsonDene(metin) {
  if (typeof metin !== "string" || !metin) return null;
  try { return JSON.parse(metin); } catch { return null; }
}

function ydOzet(veri) {
  const hamDepo = ydDuzNesneMi(veri?.depo) ? veri.depo : {};
  const depo = {};
  let ekstraAtlanan = 0;
  for (const [k, v] of Object.entries(hamDepo)) {
    if (YD_YASAK_ANAHTAR.has(k) || !ydOnekliMi(k)) ekstraAtlanan++;
    else depo[k] = v;
  }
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
  const atlananAnahtar = (Number(veri?.atlananAnahtar) || 0) + ekstraAtlanan;
  const tarih = typeof veri?.tarih === "string" ? veri.tarih : null;
  return { tarih, cizim, islem, strateji, gunluk, gunlukIslem, gunlukNot, gunlukHafta, resim, anahtar, atlananAnahtar };
}

function ydOzetMetni(ozet, secenek = {}) {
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
  if (ozet.atlananAnahtar > 0) {
    satirlar.push(`• ${ydSayi(ozet.atlananAnahtar)} bilinmeyen anahtar atlandı`);
  }
  satirlar.push("");
  satirlar.push(
    secenek.oncekiHaleDon
      ? "Onaylarsan son geri yüklemeden önceki hâl geri yüklenecek ve sayfa yenilenecek."
      : "Onaylarsan önce mevcut verilerinin yedeği tarayıcı veritabanına kaydedilip indirilecek, sonra bu yedek geri yüklenecek ve sayfa yenilenecek."
  );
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

// ─── IndexedDB (backtest-defteri-yedek: oncesi + bekleyen) ──────────────────
async function ydYedekDbAc(olustur = true) {
  if (typeof indexedDB === "undefined") return null;
  if (!olustur && typeof indexedDB.databases === "function") {
    const liste = await indexedDB.databases().catch(() => null);
    if (Array.isArray(liste) && !liste.some((d) => d.name === YD_ONCESI_DB)) return null;
  }
  let yukseltildi = false;
  return new Promise((coz, reddet) => {
    let istek;
    try { istek = olustur ? indexedDB.open(YD_ONCESI_DB, 1) : indexedDB.open(YD_ONCESI_DB); }
    catch { reddet(new Error("Yedek veritabanı açılamadı.")); return; }
    istek.onupgradeneeded = () => {
      if (!olustur) {
        yukseltildi = true;
        try { istek.transaction?.abort(); } catch { /* veritabanı yoksa boş oluşturma */ }
        return;
      }
      const acilan = istek.result;
      if (!acilan.objectStoreNames.contains(YD_ONCESI_DEPO)) {
        acilan.createObjectStore(YD_ONCESI_DEPO, { keyPath: "id", autoIncrement: true });
      }
      if (!acilan.objectStoreNames.contains(YD_BEKLEYEN_DEPO)) {
        acilan.createObjectStore(YD_BEKLEYEN_DEPO, { keyPath: "id" });
      }
    };
    istek.onsuccess = () => coz(istek.result);
    istek.onerror = () => {
      if (!olustur && yukseltildi) coz(null);
      else reddet(istek.error || new Error("Yedek veritabanı açılamadı."));
    };
    istek.onblocked = () => reddet(new Error("Yedek veritabanı başka bir sekmede kilitli."));
  });
}

async function ydOncesiKaydet(yedek) {
  const db = await ydYedekDbAc(true);
  if (!db) throw new Error("Tarayıcı yedek veritabanı kullanılamıyor.");
  try {
    return await new Promise((coz, reddet) => {
      const tx = db.transaction(YD_ONCESI_DEPO, "readwrite");
      const store = tx.objectStore(YD_ONCESI_DEPO);
      let yeniId = null;
      const ekleReq = store.add({
        tarih: yedek.tarih || new Date().toISOString(),
        zaman: Date.now(),
        yedek,
      });
      ekleReq.onsuccess = () => {
        yeniId = ekleReq.result;
        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          const anahtarlar = (keysReq.result || []).slice().sort((a, b) => Number(a) - Number(b));
          while (anahtarlar.length > YD_ONCESI_SINIR) {
            store.delete(anahtarlar.shift());
          }
        };
      };
      tx.oncomplete = () => coz(yeniId);
      tx.onerror = () => reddet(tx.error || new Error("Önceki yedek veritabanına yazılamadı."));
      tx.onabort = () => reddet(tx.error || new Error("Önceki yedek kaydı iptal edildi."));
    });
  } finally {
    db.close();
  }
}

async function ydOncesiListele() {
  const db = await ydYedekDbAc(false);
  if (!db) return [];
  try {
    if (!db.objectStoreNames.contains(YD_ONCESI_DEPO)) return [];
    const kayitlar = await new Promise((coz, reddet) => {
      const tx = db.transaction(YD_ONCESI_DEPO, "readonly");
      const req = tx.objectStore(YD_ONCESI_DEPO).getAll();
      req.onsuccess = () => coz(req.result || []);
      req.onerror = () => reddet(req.error || new Error("Önceki yedekler okunamadı."));
      tx.onabort = () => reddet(tx.error || new Error("Önceki yedek okuma işlemi iptal edildi."));
    });
    return kayitlar.sort((a, b) => Number(b.id) - Number(a.id));
  } finally {
    db.close();
  }
}

async function ydSonOncesiOku() {
  const liste = await ydOncesiListele();
  return liste[0] || null;
}

async function ydBekleyenYaz(depo, silinecek = []) {
  const db = await ydYedekDbAc(true);
  if (!db) throw new Error("Tarayıcı yedek veritabanı kullanılamıyor.");
  const id = `b-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    await new Promise((coz, reddet) => {
      const tx = db.transaction(YD_BEKLEYEN_DEPO, "readwrite");
      tx.objectStore(YD_BEKLEYEN_DEPO).put({ id, depo, silinecek, zaman: Date.now() });
      tx.oncomplete = () => coz();
      tx.onerror = () => reddet(tx.error || new Error("Bekleyen yedek kaydedilemedi."));
      tx.onabort = () => reddet(tx.error || new Error("Bekleyen yedek kaydı iptal edildi."));
    });
    return id;
  } finally {
    db.close();
  }
}

async function ydBekleyenOkuVeSil(id) {
  const db = await ydYedekDbAc(false);
  if (!db) return null;
  try {
    if (!db.objectStoreNames.contains(YD_BEKLEYEN_DEPO)) return null;
    return await new Promise((coz, reddet) => {
      const tx = db.transaction(YD_BEKLEYEN_DEPO, "readwrite");
      const store = tx.objectStore(YD_BEKLEYEN_DEPO);
      let kayit = null;
      const req = store.get(id);
      req.onsuccess = () => {
        kayit = req.result || null;
        if (kayit) store.delete(id);
      };
      req.onerror = () => reddet(req.error || new Error("Bekleyen yedek okunamadı."));
      tx.oncomplete = () => coz(kayit);
      tx.onabort = () => reddet(tx.error || new Error("Bekleyen yedek işlemi iptal edildi."));
    });
  } finally {
    db.close();
  }
}

// ─── Yenileme bayrağı ve açılışta yeniden yazma ───────────────────────────────
function ydDepoAnahtarYaz(depoHedef, kaynakDepo, silinecek = []) {
  if (!depoHedef || !ydDuzNesneMi(kaynakDepo)) return 0;
  let yazilan = 0;
  for (const [k, v] of Object.entries(kaynakDepo)) {
    if (YD_YASAK_ANAHTAR.has(k) || !ydOnekliMi(k) || typeof v !== "string") continue;
    if (typeof depoHedef.setItem === "function") depoHedef.setItem(k, v);
    else depoHedef[k] = v;
    yazilan++;
  }
  if (Array.isArray(silinecek)) {
    for (const k of silinecek) {
      if (YD_YASAK_ANAHTAR.has(k) || !ydOnekliMi(k)) continue;
      if (typeof depoHedef.removeItem === "function") depoHedef.removeItem(k);
      else delete depoHedef[k];
    }
  }
  return yazilan;
}

function ydAcilisBildir(paket, yazilan) {
  if (paket?.resimHatasi) {
    ydBildir(`Veriler geri yüklendi ancak resimler yazılamadı: ${paket.resimHatasi}`, "warning");
    return;
  }
  const aSayisi = paket?.yazilanAnahtar ?? yazilan;
  const rSayisi = paket?.yazilanResim ?? 0;
  ydBildir(`Yedek geri yüklendi: ${ydSayi(aSayisi)} anahtar, ${ydSayi(rSayisi)} resim.`, "success");
}

async function ydBayrakKoy(depoVeri, bilgi = {}, secenek = {}) {
  const oturum = secenek.oturum ?? (typeof sessionStorage !== "undefined" ? sessionStorage : null);
  if (!oturum || typeof oturum.setItem !== "function") return { ok: false };
  const silinecek = Array.isArray(bilgi.silinecek) ? bilgi.silinecek : [];
  const resimHatasi = bilgi.resimHatasi || null;
  const yazilanAnahtar = bilgi.yazilanAnahtar ?? Object.keys(depoVeri || {}).length;
  const yazilanResim = bilgi.yazilanResim ?? 0;
  // Her bayrak tek bir geri yüklemeye aittir: kimlik + zaman taşır; eski bayrak önce silinir.
  const kimlik = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const zaman = Date.now();
  try { oturum.removeItem(YD_BAYRAK); } catch { /* önemsiz */ }
  const paket = { kimlik, zaman, depo: depoVeri, silinecek, resimHatasi, yazilanAnahtar, yazilanResim };
  const metin = JSON.stringify(paket);
  const sinir = secenek.sinir ?? YD_OTURUM_SINIR;
  if (metin.length <= sinir) {
    try {
      oturum.setItem(YD_BAYRAK, metin);
      return { ok: true, kaynak: "session" };
    } catch {
      // sessionStorage kotası dolduysa IndexedDB kimliği ile devam et.
    }
  }
  const idbId = await ydBekleyenYaz(depoVeri, silinecek);
  oturum.setItem(YD_BAYRAK, JSON.stringify({ kimlik, zaman, idbId, resimHatasi, yazilanAnahtar, yazilanResim }));
  return { ok: true, kaynak: "idb", idbId };
}

async function ydAcilisKontrol(secenek = {}) {
  const oturum = secenek.oturum ?? (typeof sessionStorage !== "undefined" ? sessionStorage : null);
  const depoHedef = secenek.depo ?? (typeof localStorage !== "undefined" ? localStorage : null);
  if (!oturum || typeof oturum.getItem !== "function") return null;
  const ham = oturum.getItem(YD_BAYRAK);
  if (!ham) return null;
  try { oturum.removeItem(YD_BAYRAK); } catch { /* önemsiz */ }
  const paket = ydJsonDene(ham);
  if (!ydDuzNesneMi(paket)) return null;
  // Kimliksiz ya da bayatlamış (yenileme hiç gelmemiş) bayrak uygulanmaz.
  if (typeof paket.kimlik !== "string" || !Number.isFinite(paket.zaman) || Date.now() - paket.zaman > YD_BAYRAK_OMUR) {
    if (typeof paket.idbId === "string" && paket.idbId) { try { await ydBekleyenOkuVeSil(paket.idbId); } catch { /* önemsiz */ } }
    return null;
  }

  // Sayfanın başlangıç betikleri çalışmadan önce eşzamanlı olarak depoyu tazele.
  if (ydDuzNesneMi(paket.depo)) {
    const yazilan = ydDepoAnahtarYaz(depoHedef, paket.depo, paket.silinecek);
    ydAcilisBildir(paket, yazilan);
    return { ok: true, kaynak: "session", yazilan };
  }

  if (typeof paket.idbId === "string" && paket.idbId) {
    const bekleyen = await ydBekleyenOkuVeSil(paket.idbId);
    if (!bekleyen || !ydDuzNesneMi(bekleyen.depo)) return null;
    const yazilan = ydDepoAnahtarYaz(depoHedef, bekleyen.depo, bekleyen.silinecek);
    ydAcilisBildir(paket, yazilan);
    return { ok: true, kaynak: "idb", yazilan };
  }
  return null;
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
    oncekiHaleDon = false,
    silFazlalari = false,
    bayrak = Boolean(yenile),
  } = secenek;

  const dogrulama = ydDogrula(girdi);
  if (!dogrulama.gecerli) {
    ydBildir(dogrulama.hata, "error");
    return { ok: false, hata: dogrulama.hata };
  }

  const ozet = ydOzet(dogrulama.veri);
  if (onay && typeof confirm === "function" && !confirm(ydOzetMetni(ozet, { oncekiHaleDon }))) {
    return { ok: false, iptal: true, ozet };
  }

  // Önceki bir geri yüklemeden kalan bayrak bu geri yüklemenin üstüne yazılmasın.
  try { if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(YD_BAYRAK); } catch { /* önemsiz */ }

  // Yazmadan önce mevcut verinin tam kopyasını al (hata olursa geri alma ve IndexedDB kaydı için).
  const mevcutDepo = ydDepoTopla(depo);
  let oncekiYedek = null;
  let oncekiKayitId = null;
  if (yedekle) {
    try {
      let mevcutResim = [];
      if (resimYaz) {
        try { mevcutResim = await ydResimleriOku(); } catch { mevcutResim = []; }
      }
      const simdi = new Date();
      oncekiYedek = ydNesneOlustur(mevcutDepo, mevcutResim, simdi);
      oncekiKayitId = await ydOncesiKaydet(oncekiYedek);
      try {
        ydIndir(ydDosyaAdi(simdi, "oncesi"), JSON.stringify(oncekiYedek));
      } catch {
        // İndirme engellense de IndexedDB kaydı alındığı için geri yükleme güvenli sürer.
      }
    } catch (e) {
      const hata = `Mevcut verinin yedeği tarayıcı veritabanına kaydedilemedi, işlem durduruldu: ${e.message}`;
      ydBildir(hata, "error");
      return { ok: false, hata };
    }
  }

  // Yedekteki anahtarları yaz; yarıda kota hatası olursa önceki kopyayı geri yaz ve yenileme yapma.
  const geriKaynak = oncekiYedek ? oncekiYedek.depo : mevcutDepo;
  const degisenAnahtarlar = [];
  const silinenAnahtarlar = [];
  let yazilanAnahtar = 0;
  try {
    for (const [k, v] of Object.entries(dogrulama.veri.depo)) {
      if (YD_YASAK_ANAHTAR.has(k) || !ydOnekliMi(k)) continue;
      degisenAnahtarlar.push(k);
      if (typeof depo?.setItem === "function") depo.setItem(k, v);
      else if (depo) depo[k] = v;
      yazilanAnahtar++;
    }
    if (silFazlalari && depo) {
      const mevcutSonra = ydDepoTopla(depo);
      for (const k of Object.keys(mevcutSonra)) {
        if (YD_YASAK_ANAHTAR.has(k) || !ydOnekliMi(k)) continue;
        if (!Object.prototype.hasOwnProperty.call(dogrulama.veri.depo, k)) {
          silinenAnahtarlar.push(k);
          if (typeof depo.removeItem === "function") depo.removeItem(k);
          else delete depo[k];
        }
      }
    }
  } catch {
    let geriAlindi = true;
    try {
      for (const k of degisenAnahtarlar) {
        if (!Object.prototype.hasOwnProperty.call(geriKaynak, k)) {
          if (typeof depo?.removeItem === "function") depo.removeItem(k);
          else if (depo) delete depo[k];
        }
      }
      for (const k of new Set([...degisenAnahtarlar, ...silinenAnahtarlar])) {
        if (Object.prototype.hasOwnProperty.call(geriKaynak, k)) {
          if (typeof depo?.setItem === "function") depo.setItem(k, geriKaynak[k]);
          else if (depo) depo[k] = geriKaynak[k];
        }
      }
    } catch {
      geriAlindi = false;
    }
    const hata = geriAlindi
      ? "Geri yükleme tamamlanamadı (tarayıcı deposu dolu veya kapalı). Önceki veriler geri alındı."
      : "Geri yükleme tamamlanamadı (tarayıcı deposu dolu veya kapalı) ve önceki verilerin bir kısmı geri alınamadı.";
    ydBildir(hata, "error");
    return { ok: false, hata, geriAlindi, ozet, yazilanAnahtar, oncekiYedek, oncekiKayitId };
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

  if (bayrak) {
    try {
      await ydBayrakKoy(dogrulama.veri.depo, {
        silinecek: silinenAnahtarlar,
        resimHatasi,
        yazilanAnahtar,
        yazilanResim,
      });
    } catch { /* oturum bayrağı yazılamazsa yenileme yine devam eder */ }
  }

  if (typeof yenile === "function") {
    yenile();
  } else if (yenile && typeof location !== "undefined" && typeof location.reload === "function") {
    setTimeout(ydKoru(() => location.reload()), 150);
  }

  return { ok: true, ozet, yazilanAnahtar, yazilanResim, oncekiYedek, oncekiKayitId, resimHatasi };
}

async function ydOncekiHaleDon(secenek = {}) {
  let kayit;
  try {
    kayit = await ydSonOncesiOku();
  } catch (e) {
    const hata = `Önceki yedek okunamadı: ${e.message}`;
    ydBildir(hata, "error");
    return { ok: false, hata };
  }
  if (!kayit || !kayit.yedek) {
    const hata = "Geri dönülecek önceki yedek bulunamadı.";
    ydBildir(hata, "warning");
    return { ok: false, hata };
  }
  return ydGeriYukle(kayit.yedek, {
    onay: true,
    yedekle: false,
    yenile: true,
    oncekiHaleDon: true,
    silFazlalari: true,
    ...secenek,
  });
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
    ".m-gezinme .yd-dugme svg{width:17px;height:17px;display:block}" +
    ".yd-menu{position:fixed;z-index:2000;min-width:240px;padding:4px;background:var(--m-panel);border:1px solid var(--m-cizgi);border-radius:var(--m-kose-kutu);display:flex;flex-direction:column;gap:2px}" +
    ".yd-menu[hidden]{display:none}" +
    ".yd-menu-oge{display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;padding:7px 10px;border:0;border-radius:var(--m-kose);background:transparent;color:var(--m-yazi);font:12px/1.35 var(--m-yazi-tipi);text-align:left;cursor:pointer}" +
    ".yd-menu-oge:hover:not(:disabled){background:var(--m-hover)}" +
    ".yd-menu-oge:focus-visible{outline:2px solid var(--m-vurgu);outline-offset:-1px}" +
    ".yd-menu-oge:disabled{opacity:.48;cursor:default}" +
    ".yd-menu-alt{font-size:11px;color:var(--m-yazi2)}";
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

  ydStilEkle();

  if (ustAraclar) {
    ustAraclar.insertAdjacentHTML("beforeend",
      ydDugmeHtml("yd-yedekle", "d kare", "Bütün verileri yedekle", YD_IKON_DISA, false) +
      ydDugmeHtml("yd-geri-yukle", "d kare", "Yedeği geri yükle", YD_IKON_ICE, false));
  } else {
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

  const geriDugme = document.querySelector("#yd-geri-yukle");
  if (geriDugme) {
    geriDugme.setAttribute("aria-haspopup", "menu");
    geriDugme.setAttribute("aria-expanded", "false");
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

  let menu = document.querySelector("#yd-menu");
  if (!menu) {
    menu = document.createElement("div");
    menu.id = "yd-menu";
    menu.className = "yd-menu";
    menu.setAttribute("role", "menu");
    menu.hidden = true;
    menu.innerHTML =
      '<button type="button" id="yd-dosyadan-sec" class="yd-menu-oge" role="menuitem">' +
        '<span>Dosyadan geri yükle…</span>' +
        '<span class="yd-menu-alt">JSON yedek dosyasını seç</span>' +
      '</button>' +
      '<button type="button" id="yd-onceki-hale-don" class="yd-menu-oge" role="menuitem">' +
        '<span>Son geri yüklemeden önceki hâle dön</span>' +
        '<span class="yd-menu-alt">Kontrol ediliyor…</span>' +
      '</button>';
    document.body.appendChild(menu);
  }

  const oncekiDugme = menu.querySelector("#yd-onceki-hale-don");
  const oncekiAlt = oncekiDugme?.querySelector(".yd-menu-alt");

  function menuKapat() {
    if (menu.hidden) return;
    menu.hidden = true;
    menu.removeAttribute("data-kisayol-kapali");
    geriDugme?.setAttribute("aria-expanded", "false");
  }

  async function menuAc() {
    menu.hidden = false;
    menu.setAttribute("data-kisayol-kapali", "1");
    geriDugme?.setAttribute("aria-expanded", "true");
    if (geriDugme) {
      const r = geriDugme.getBoundingClientRect();
      const mr = menu.getBoundingClientRect();
      const x = Math.max(8, Math.min(window.innerWidth - mr.width - 8, r.right - mr.width));
      const y = Math.max(8, Math.min(window.innerHeight - mr.height - 8, r.bottom + 4));
      menu.style.left = `${Math.round(x)}px`;
      menu.style.top = `${Math.round(y)}px`;
    }
    if (oncekiDugme) {
      oncekiDugme.disabled = true;
      if (oncekiAlt) oncekiAlt.textContent = "Kontrol ediliyor…";
      try {
        const son = await ydSonOncesiOku();
        if (menu.hidden) return;
        if (son && son.yedek) {
          oncekiDugme.disabled = false;
          const t = son.tarih ? new Date(son.tarih) : null;
          const tarihYazi = t && !Number.isNaN(t.getTime()) ? t.toLocaleString("tr-TR") : "kayıtlı";
          if (oncekiAlt) oncekiAlt.textContent = `Son kayıt: ${tarihYazi}`;
        } else {
          oncekiDugme.disabled = true;
          if (oncekiAlt) oncekiAlt.textContent = "Henüz önceki kayıt yok";
        }
      } catch {
        if (menu.hidden) return;
        oncekiDugme.disabled = true;
        if (oncekiAlt) oncekiAlt.textContent = "Kayıtlar okunamadı";
      }
    }
  }

  ydDinle(document.querySelector("#yd-yedekle"), "click", ydKoru(ydDisaAktar));
  ydDinle(geriDugme, "click", ydKoru((e) => {
    e.stopPropagation();
    if (menu.hidden) menuAc();
    else menuKapat();
  }));
  ydDinle(menu.querySelector("#yd-dosyadan-sec"), "click", ydKoru(() => {
    menuKapat();
    const d = document.querySelector("#yd-dosya");
    if (d) d.click();
  }));
  ydDinle(oncekiDugme, "click", ydKoru(async () => {
    menuKapat();
    await ydOncekiHaleDon();
  }));
  ydDinle(document, "click", ydKoru((e) => {
    if (menu.hidden) return;
    if (menu.contains(e.target) || geriDugme?.contains(e.target)) return;
    menuKapat();
  }));
  ydDinle(window, "keydown", ydKoru((e) => {
    if (e.key !== "Escape" || menu.hidden) return;
    menuKapat();
    geriDugme?.focus();
    e.preventDefault();
    e.stopImmediatePropagation();
  }), true);
  ydDinle(girdi, "change", ydKoru(async () => {
    const dosya = girdi.files?.[0];
    girdi.value = "";
    if (dosya) await ydDosyadanYukle(dosya);
  }));
}

ydKoru(() => ydAcilisKontrol())();
ydArayuzKur();

if (typeof modulHazir === "function") modulHazir("yedek");
