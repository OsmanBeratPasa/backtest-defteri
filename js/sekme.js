"use strict";

// Çizim sekmeleri (Tur 17): aynı grafik (parite) birden çok sekmede açılır; her sekmenin kendi çizim listesi vardır.
// Amaç: backtest yaparken güncel analiz çizimlerini silmek zorunda kalmamak. "Ana" sekme bugünkü çizimlerdir
// (depodaki eski kayıtlar olduğu gibi Ana'da kalır); "+" ile açılan sekmeler boş başlar ve kapatılana kadar durur.
// Sekme kapatılınca içindeki çizimler de silinir (onay istenir). Göstergeler bütün sekmelerde ortaktır.
// Tur 33 (Osman: "ana canlı, backtest sekmesi replay; ikisini ayır"): her sekme kendi modunu da tutar: canlı mı
// replay mi, replay saati, zaman dilimi ve replay oturumu (R, işlem sayısı). Sekmeden çıkarken o an kaydedilir, sekmeye
// girerken uygulanır. Kaydı olmayan sekme (yeni açılan, ya da bu sürümden önce açılmış) grafiği olduğu gibi devralır.
// Kayıt ayarda: ayar.sekmeModu["parite~id"] = { replay, zd, saat, oturum } (Ana'nın id'si "ana").
//
// Depo: çizimler aynı anahtarda (backtest-replay-cizimler) tutulur. Ana sekmenin listesi `depo[parite]`, öbürlerinin
// `depo["parite~sekmeId"]`. Sekme listesi ayarda: ayar.sekmeler[parite] = { liste: [{ id, ad }], aktif }. Hiç sekme
// açılmadıysa alan yoktur (eski kurulum hiçbir şey değişmeden açılır).
//
// Ortak arayüz: cizimAnahtari() (js/cizim/cekirdek.js cizimler()'de kullanır), sekmeAdi().
// Açık işlem ya da bekleyen emir varken sekme değiştirilmez ve kapatılmaz: stop/hedef denetimi yalnız etkin sekmenin
// çizimlerine bakar; işlem başka sekmede kalırsa donardı.

const SEKME_ANA = "ana";
const SEKME_AYRAC = "~";
const skNesne = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);

function sekmeKaydi(parite = durum.parite) {
  const k = skNesne(ayar.sekmeler)?.[parite];
  const liste = Array.isArray(k?.liste) ? k.liste.filter((s) => s && typeof s.id === "string" && s.id && s.id !== SEKME_ANA) : [];
  const aktif = liste.some((s) => s.id === k?.aktif) ? k.aktif : SEKME_ANA;
  return { liste, aktif };
}
function sekmeKaydiYaz(parite, k) {
  if (!skNesne(ayar.sekmeler)) ayar.sekmeler = {};
  if (k.liste.length) ayar.sekmeler[parite] = { liste: k.liste, aktif: k.aktif };
  else delete ayar.sekmeler[parite];
  if (!Object.keys(ayar.sekmeler).length) delete ayar.sekmeler;
  ayarKaydet();
}

function cizimAnahtari() {
  const aktif = sekmeKaydi().aktif;
  return aktif === SEKME_ANA ? durum.parite : durum.parite + SEKME_AYRAC + aktif;
}
// Etkin sekmenin adı; Ana'dan başka sekme yoksa "" (mesajlarda sekme adı yalnız birden çok sekme varken anılır).
function sekmeAdi() {
  const k = sekmeKaydi();
  if (!k.liste.length) return "";
  return k.aktif === SEKME_ANA ? "Ana" : (k.liste.find((s) => s.id === k.aktif)?.ad || "Sekme");
}

// Etkin sekmede açık işlem ya da bekleyen emir (Long/Short, durum "acik"; bekleyen emir de "acik" + bekliyor).
const sekmeIslemVar = (liste = cizimler()) => liste.some((c) => (c?.tur === "long" || c?.tur === "short") && c.durum === "acik");
const sekmeMesgul = () => !!(cizim.yapim || cizim.surukle);

// ─── Sekmenin modu (Tur 33) ──────────────────────────────────────────────────
const skModAnahtari = (id, parite = durum.parite) => parite + SEKME_AYRAC + id;
function sekmeModu(id, parite = durum.parite) {
  const m = skNesne(skNesne(ayar.sekmeModu)?.[skModAnahtari(id, parite)]);
  return m && typeof m.replay === "boolean" && ZD[m.zd] ? m : null;
}
// O anki grafiğin modunu id sekmesine yazar (sekmeden çıkarken).
function sekmeModuKaydet(id) {
  if (!durum.mumlar?.[durum.i]) return;
  if (!skNesne(ayar.sekmeModu)) ayar.sekmeModu = {};
  ayar.sekmeModu[skModAnahtari(id)] = durum.replay
    ? { replay: true, zd: durum.zd, saat: replaySaati(),
        oturum: { islemler: oturum.islemler.map((x) => ({ ...x })), ...(oturum.baslangic != null ? { baslangic: oturum.baslangic } : {}) } }
    : { replay: false, zd: durum.zd };
  ayarKaydet();
}
function sekmeModuSil(id) {
  if (!skNesne(ayar.sekmeModu)) return;
  delete ayar.sekmeModu[skModAnahtari(id)];
  if (!Object.keys(ayar.sekmeModu).length) delete ayar.sekmeModu;
  ayarKaydet();
}
// id sekmesinin kayıtlı modunu grafiğe uygular. Kayıt yoksa grafik olduğu gibi kalır. Replay sekmesi kendi saatine ve
// oturumuna döner; canlı sekme replay'i bitirmeden (oturumu silmeden, oturum replay sekmesinin kaydında) canlıya geçer.
function sekmeModuUygula(id) {
  const m = sekmeModu(id);
  if (!m || !durum.mumlar) return null;
  if (!m.replay && !durum.replay && m.zd === durum.zd) return null;
  if (m.replay && durum.replay && m.zd === durum.zd && m.saat === replaySaati() && !m.oturum) return null;
  durdur();
  secimIptal();
  if (m.replay && Number.isFinite(m.saat)) {
    if (m.oturum) {
      oturum.islemler = Array.isArray(m.oturum.islemler) ? m.oturum.islemler.map((x) => ({ ...x })) : [];
      if (m.oturum.baslangic != null) oturum.baslangic = m.oturum.baslangic; else delete oturum.baslangic;
      oturumKaydet();
      oturumYaz();
    }
    durum.replay = true;
    return yukleVeKonumla(durum.parite, m.zd, m.saat);
  }
  if (durum.replay) oturumSifirla(); // canlı sekmede oturum yok (replay sekmesinin oturumu kendi kaydında)
  durum.replay = false;
  return yukleVeKonumla(durum.parite, m.zd, null);
}

function sekmeGec(id) {
  const k = sekmeKaydi();
  if (id === k.aktif || (id !== SEKME_ANA && !k.liste.some((s) => s.id === id))) return false;
  if (sekmeMesgul()) return false;
  if (sekmeIslemVar()) { bildir("Bu sekmede açık işlem ya da bekleyen emir var: önce kapat, sonra sekme değiştir.", "warning"); return false; }
  guvenli("sekme", sekmeModuKaydet)(k.aktif);
  sekmeKaydiYaz(durum.parite, { liste: k.liste, aktif: id });
  cizim.secili = null;
  cizim.uzerinde = null;
  sekmeleriCiz();
  yenidenCiz();
  guvenli("sekme", sekmeModuUygula)(id);
  return true;
}

function sekmeEkle() {
  if (sekmeMesgul()) return null;
  if (sekmeIslemVar()) { bildir("Bu sekmede açık işlem ya da bekleyen emir var: önce kapat, sonra yeni sekme aç.", "warning"); return null; }
  const k = sekmeKaydi();
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let n = k.liste.length + 1;
  while (k.liste.some((s) => s.ad === `Backtest ${n}`)) n++;
  k.liste.push({ id, ad: `Backtest ${n}` });
  sekmeKaydiYaz(durum.parite, { liste: k.liste, aktif: k.aktif });
  sekmeGec(id);
  return id;
}

function sekmeKapat(id) {
  if (id === SEKME_ANA || sekmeMesgul()) return false;
  const k = sekmeKaydi(), s = k.liste.find((x) => x.id === id);
  if (!s) return false;
  const anahtar = durum.parite + SEKME_AYRAC + id;
  const liste = Array.isArray(cizim.depo[anahtar]) ? cizim.depo[anahtar] : [];
  if (sekmeIslemVar(liste)) { bildir(`"${s.ad}" sekmesinde açık işlem ya da bekleyen emir var: önce kapat.`, "warning"); return false; }
  if (liste.length && !confirm(`"${s.ad}" sekmesi ve içindeki ${liste.length} çizim silinsin mi?`)) return false;
  const kalan = k.liste.filter((x) => x.id !== id);
  const aktif = k.aktif === id ? (kalan[Math.max(0, k.liste.indexOf(s) - 1)]?.id || SEKME_ANA) : k.aktif;
  delete cizim.depo[anahtar];
  cizimKaydet();
  for (const c of liste) turCagir(c, "silinince");
  sekmeModuSil(id);
  sekmeKaydiYaz(durum.parite, { liste: kalan, aktif });
  cizim.secili = null;
  cizim.uzerinde = null;
  sekmeleriCiz();
  yenidenCiz();
  if (aktif !== k.aktif) guvenli("sekme", sekmeModuUygula)(aktif);
  return true;
}

function sekmeYenidenAdlandir(id) {
  const k = sekmeKaydi(), s = k.liste.find((x) => x.id === id);
  if (!s) return false;
  const yeni = prompt("Sekmenin adı:", s.ad);
  const ad = String(yeni ?? "").trim().slice(0, 40);
  if (!ad || ad === s.ad) return false;
  s.ad = ad;
  sekmeKaydiYaz(durum.parite, k);
  sekmeleriCiz();
  return true;
}

// ─── Arayüz: ikinci satırın sağ ucunda sekme şeridi ──────────────────────────
const SEKME_KAP = (() => {
  const satir = document.querySelector("#satir");
  if (!satir) return null;
  const kap = document.createElement("div");
  kap.id = "sekmeler";
  kap.className = "sekmeler";
  kap.setAttribute("role", "tablist");
  kap.setAttribute("aria-label", "Çizim sekmeleri");
  satir.appendChild(kap);
  return kap;
})();

function sekmeleriCiz() {
  if (!SEKME_KAP) return;
  const k = sekmeKaydi();
  const sekme = (id, ad, kapatilir) =>
    `<button type="button" class="sekme" role="tab" data-sekme="${kacis(id)}" aria-selected="${id === k.aktif}"` +
    (kapatilir ? ` data-ipucu="${kacis(ad)}" data-ek="Çift tık: yeniden adlandır"` : ` data-ipucu="Ana" data-ek="Güncel çizimlerin"`) +
    `><span class="sekme-ad">${kacis(ad)}</span>` +
    (kapatilir ? `<span class="sekme-kapat" data-kapat="${kacis(id)}" role="button" aria-label="${kacis(ad)} sekmesini kapat">×</span>` : "") +
    `</button>`;
  SEKME_KAP.innerHTML = sekme(SEKME_ANA, "Ana", false) + k.liste.map((s) => sekme(s.id, s.ad, true)).join("") +
    `<button type="button" class="sekme-ekle" data-sekme-ekle aria-label="Yeni sekme" data-ipucu="Yeni sekme" data-ek="Aynı grafik, boş çizim listesi (backtest için)">+</button>`;
}

if (SEKME_KAP) {
  dinle(SEKME_KAP, "click", (e) => {
    const kapat = e.target.closest("[data-kapat]");
    if (kapat) { e.stopPropagation(); sekmeKapat(kapat.dataset.kapat); return; }
    if (e.target.closest("[data-sekme-ekle]")) { sekmeEkle(); return; }
    const b = e.target.closest("[data-sekme]");
    if (b) sekmeGec(b.dataset.sekme);
  }, "sekme");
  dinle(SEKME_KAP, "dblclick", (e) => {
    const b = e.target.closest("[data-sekme]");
    if (b && b.dataset.sekme !== SEKME_ANA && !e.target.closest("[data-kapat]")) sekmeYenidenAdlandir(b.dataset.sekme);
  }, "sekme");
  // Orta tık sekmeyi kapatır (tarayıcı sekmeleri gibi).
  dinle(SEKME_KAP, "auxclick", (e) => {
    const b = e.target.closest("[data-sekme]");
    if (e.button === 1 && b && b.dataset.sekme !== SEKME_ANA) { e.preventDefault(); sekmeKapat(b.dataset.sekme); }
  }, "sekme");
}

// Parite değişince o paritenin sekmeleri gelir.
olay.dinle("kurulum", sekmeleriCiz, "sekme");

modulHazir("sekme");
