"use strict";

// Ekran görüntüleri. localStorage'a sığmazlar (birkaç MB'lık PNG); IndexedDB'de saklanır ve işlem kaydı yalnızca
// kimliği tutar. Kayıt: { id, tur (mime), blob, kucuk (küçük resmin data: adresi, listede hızlı gösterilsin
// diye), en, boy, eklenme }. Veritabanı açılamazsa (gizli pencere, kapalı depo) her çağrı anlaşılır bir hata verir;
// sayfanın geri kalanı çalışır.

const GN_RESIM_DB = "gunluk.resimler";
const GN_RESIM_DEPO = "resimler";
const GN_KUCUK_EN = 360, GN_KUCUK_BOY = 220;

const gnResim = {
  _db: null,
  _kucuk: new Map(),   // id → küçük resmin adresi (bellekte; ekranda tekrar tekrar istenir)

  ac() {
    if (this._db) return this._db;
    this._db = new Promise((coz, reddet) => {
      let istek;
      try { istek = indexedDB.open(GN_RESIM_DB, 1); } catch (e) { reddet(new Error("Resim deposu açılamadı.")); return; }
      istek.onupgradeneeded = () => {
        const db = istek.result;
        if (!db.objectStoreNames.contains(GN_RESIM_DEPO)) db.createObjectStore(GN_RESIM_DEPO, { keyPath: "id" });
      };
      istek.onsuccess = () => coz(istek.result);
      istek.onerror = () => reddet(new Error("Resim deposu açılamadı."));
      istek.onblocked = () => reddet(new Error("Resim deposu başka bir sekmede kilitli."));
    });
    this._db.catch(() => { this._db = null; });
    return this._db;
  },

  // f(depo) içinde istekler; sonuç son isteğin değeri. kip: "readonly" | "readwrite".
  async _is(kip, f) {
    const db = await this.ac();
    return new Promise((coz, reddet) => {
      const tx = db.transaction(GN_RESIM_DEPO, kip);
      let sonuc;
      const r = f(tx.objectStore(GN_RESIM_DEPO));
      if (r) r.onsuccess = () => { sonuc = r.result; };
      tx.oncomplete = () => coz(sonuc);
      tx.onerror = () => reddet(tx.error || new Error("Resim deposunda hata."));
      tx.onabort = () => reddet(tx.error || new Error("Resim kaydedilemedi (depo dolu olabilir)."));
    });
  },

  // Resim dosyasını (Blob/File) küçük resmiyle birlikte kaydeder. Kayıt döner (blob'suz).
  async ekle(blob) {
    if (!blob || !/^image\//.test(blob.type)) throw new Error("Bu dosya bir resim değil.");
    const { kucuk, en, boy } = await gnKucukResim(blob);
    const kayit = { id: "r" + gnYeniId(), tur: blob.type, blob, kucuk, en, boy, eklenme: Date.now() };
    await this._is("readwrite", (d) => d.put(kayit));
    this._kucuk.set(kayit.id, kucuk);
    return { id: kayit.id, kucuk, en, boy };
  },
  al(id) { return this._is("readonly", (d) => d.get(id)); },
  hepsi() { return this._is("readonly", (d) => d.getAll()); },
  sayi() { return this._is("readonly", (d) => d.count()); },
  async sil(idler) {
    const l = (Array.isArray(idler) ? idler : [idler]).filter(Boolean);
    if (!l.length) return;
    await this._is("readwrite", (d) => { for (const id of l) d.delete(id); });
    for (const id of l) this._kucuk.delete(id);
  },
  async temizle() { await this._is("readwrite", (d) => d.clear()); this._kucuk.clear(); },
  // Yedekten gelen kayıtları yazar: [{ id, tur, veri (data: adresi), kucuk? }]. Var olanın üstüne yazmaz (birleştirme).
  async yedektenYaz(liste, { ustuneYaz = false } = {}) {
    const varolan = new Set(ustuneYaz ? [] : (await this._is("readonly", (d) => d.getAllKeys())) || []);
    let yazilan = 0;
    for (const r of liste) {
      if (varolan.has(r.id)) continue;
      const blob = gnDataUrlBlob(r.veri);
      let kucuk = typeof r.kucuk === "string" && r.kucuk.startsWith("data:image/") ? r.kucuk : null, en = r.en || null, boy = r.boy || null;
      if (!kucuk) { try { ({ kucuk, en, boy } = await gnKucukResim(blob)); } catch { kucuk = r.veri; } }
      await this._is("readwrite", (d) => d.put({ id: r.id, tur: blob.type, blob, kucuk, en, boy, eklenme: r.eklenme || Date.now() }));
      yazilan++;
    }
    return yazilan;
  },

  // Küçük resmin adresi (önbellekten ya da depodan); bulunamazsa null.
  async kucukAdres(id) {
    if (this._kucuk.has(id)) return this._kucuk.get(id);
    const r = await this.al(id).catch(() => null);
    const k = r?.kucuk || null;
    if (k) this._kucuk.set(id, k);
    return k;
  },
};

// Blob → { kucuk (JPEG data: adresi), en, boy }. Resim açılamazsa hata verir.
async function gnKucukResim(blob) {
  let bmp;
  try { bmp = await createImageBitmap(blob); } catch { throw new Error("Bu dosya resim olarak açılamadı."); }
  const o = Math.min(1, GN_KUCUK_EN / bmp.width, GN_KUCUK_BOY / bmp.height);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * o));
  c.height = Math.max(1, Math.round(bmp.height * o));
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const sonuc = { kucuk: c.toDataURL("image/jpeg", 0.82), en: bmp.width, boy: bmp.height };
  bmp.close?.();
  return sonuc;
}

function gnBlobDataUrl(blob) {
  return new Promise((coz, reddet) => {
    const r = new FileReader();
    r.onload = () => coz(r.result);
    r.onerror = () => reddet(new Error("Resim okunamadı."));
    r.readAsDataURL(blob);
  });
}
function gnDataUrlBlob(adres) {
  const [bas, govde] = String(adres).split(",");
  const tur = (/^data:([^;]+);base64$/i.exec(bas) || [])[1] || "image/png";
  const ikili = atob(govde || "");
  const b = new Uint8Array(ikili.length);
  for (let k = 0; k < ikili.length; k++) b[k] = ikili.charCodeAt(k);
  return new Blob([b], { type: tur });
}

modulHazir("gunluk-resim");
