"use strict";

// Çizimlerin çekirdeği: çizim deposu ve doğrulaması, koordinat çevirileri, tür kaydı, stil ve şablon modeli.
// Her çizim aracı kendi dosyasındadır (js/cizim/araclar/) ve kendini cizim.turEkle(ad, tanim) ile kaydeder.
// Çizimleri grafiğe çizen katman js/cizim/katman.js'te, fare ve klavye js/cizim/fare.js'te, araç çubuğu ve
// seçili çizim çubuğu js/cizim/cubuk.js'te.
//
// Çizimler mum numarasına değil ZAMANA ve FİYATA bağlanır. Böylece 4h'te çizilen bir kutu
// 15m'ye ya da 1D'ye geçince de aynı yerde durur (TradingView'deki gibi). Çizimler parite
// başına tutulur. Ekrana çevirme her karede yeniden yapılır: zaman → dizi indeksi → piksel
// (js/grafik.js'teki diziX; grafiğe verilen pencere kaysa da doğru yer), fiyat → piksel. Grafik
// kaydırılınca, yakınlaştırılınca ya da pencereye parça eklenince çizim kendiliğinden uyar.
//
// Çizim: { id, tur, n: [{ t, p }, …], stil?, kilitli?, ad?, gizli?, zdGorunur? }. t saniye, p fiyat.

const CIZIM_ANAHTARI = "backtest-replay-cizimler";
// Depodan okunup geçersiz çıkan çizimler silinmez, buraya taşınır (aşağıda "Doğrulama").
const CIZIM_BOZUK_ANAHTARI = "backtest-replay-cizimler-bozuk";
const YAKINLIK = 7; // bir çizgiye tıklanmış sayılması için en fazla piksel mesafe
const TUTAMAK_YAKINLIK = 10; // tutamak dairesinin tutulabildiği yarıçap (çizilen daireden büyük)

const cizim = {
  depo: {},        // parite → [çizim, …]; aşağıda depodan okunur
  arac: "imlec",   // imlec ya da kayıtlı bir türün adı (yatay, polyline, kutu, fib, avwap, long, short, …)
  secili: null,    // seçili çizimin id'si
  uzerinde: null,  // farenin üstünde durduğu çizimin id'si (tutamakları görünsün diye)
  // Çizilmekte olan çizim. İki noktalı: { c, basX, basY }. Köşe köşe ("cok"): { c, cok: true }.
  // İkisinde de c.n'in son noktası fareyi izler.
  yapim: null,
  surukle: null,   // { c, tutamak: {ti, pi} | "govde", bas: {t,p}, kopya }
  // Tür kaydı: ad → tanım. Araç dosyaları cizim.turEkle ile ekler; doğrudan yazılmaz.
  turler: {},

  // Bir çizim türü (araç) ekler. Araç çubuğu, kısayollar, yardımdaki kısayol listesi ve seçili çizim
  // çubuğu bu kayıttan üretilir (js/cizim/cubuk.js "turler" olayını dinler).
  //
  //   ad            seçili çizim çubuğundaki ad ("Dikdörtgen")
  //   aracAdi       araç çubuğu ipucundaki ve yardımdaki ad; verilmezse ad ("Fibonacci düzeltme")
  //   ikon          20×20 viewBox içine SVG içeriği
  //   tus           tek harf kısayol (isteğe bağlı)
  //   sira, grup    araç çubuğundaki yer; grup: "cizim" (varsayılan) | "islem" (ayırıcının altı)
  //   kategori, bolum   Tur 45: araç sütunundaki kategori (js/cizim/cubuk.js ARAC_KATEGORILERI: "cizgiler", "fibonacci",
  //                 "desenler", "olcum", "sekiller", "notlar") ve kategorinin menüsündeki bölüm başlığı ("Kanallar").
  //                 Kategorisi olmayan araç sütunda tek başına düğmedir (Long/Short).
  //   ipucuEk       ipucunun ikinci satırı (isteğe bağlı)
  //   nokta         1: tek tık · 2: iki nokta (sürükle-bırak ya da iki tık) · "cok": köşe köşe
  //   baslat(n, x, y)   verilirse çizimi araç kendisi başlatır (pozisyon); nokta'ya bakılmaz
  //   secilince()   araç çubuğundan (ya da kısayolla) seçilince
  //   varsayilanStil, stilAlanlari   stil modeli (aşağıda "Stil")
  //   ciz(ctx, c, boyut, secili, stil)   stil = cizimStili(c)
  //   isabet(c, x, y) → null | "govde" (bütün çizimi taşı) | { ti, pi } (kenardan tutuldu)
  //   tutamaklar(c) → [{ ti, pi, t, p }, …]: ekranda (t, p) noktasında duran daire; sürüklenince
  //     c.n[ti]'nin zamanını ve c.n[pi]'nin fiyatını taşır. ti ya da pi null olabilir: o zaman
  //     tutamak yalnızca tek yönde çalışır (sol/sağ kenar yalnızca zaman, üst/alt kenar yalnızca fiyat).
  //   tutamakImleci   tutamağın üstündeki imleç (yoksa köşegen/kenar oku)
  //   govdeSabit    gövdeden sürüklenmez, yalnızca seçilir
  //   eksen(c) → { p, renk } | [ … ]   fiyat eksenindeki etiketler
  //   zamanEkseni(c) → { t, renk } | [ … ]   Tur 45: zaman eksenindeki etiketler (dikey çizgi, artı çizgi)
  //   olcek(c) → [fiyat, …]            otomatik fiyat ölçeğine katılacak fiyatlar
  //   surukleSonrasi(c), birakinca(c)  sürüklerken her adımda / bırakınca
  //   silmeOnayi(c) → soru metni | null,  silinince(c)
  //   ayarlar(c)    araca özel ayar penceresi (çift tık ve çubuktaki "Ayarlar"; araç düğmesine çift tıkta c yok)
  //   dogrula(c) → depodan okunan çizim geçerli mi (verilmezse cizimGecerli'nin genel kuralı)
  turEkle(ad, tanim) {
    if (!ad || typeof tanim?.ciz !== "function") throw new Error(`Çizim türü eksik tanımlı: ${ad}`);
    cizim.turler[ad] = { nokta: 2, grup: "cizim", sira: 1000, tutamaklar: () => [], isabet: () => null, ...tanim, kimlik: ad };
    olay.yay("turler", ad);
    return cizim.turler[ad];
  },
};

// ─── Depo ────────────────────────────────────────────────────────────────────
// Depo bozuksa (JSON değil ya da nesne değil) sayfa boş çizim listesiyle açılır; okunamayan ham kayıt
// kaybolmasın diye "bozuk" anahtarına taşınır.
cizim.depo = (() => {
  let ham = null;
  try { ham = localStorage.getItem(CIZIM_ANAHTARI); } catch { /* depo kapalı */ }
  if (ham == null) return {};
  try {
    const v = JSON.parse(ham);
    if (v && typeof v === "object" && !Array.isArray(v)) return v;
  } catch { /* aşağıda taşınır */ }
  const bozuk = cizimBozukOku();
  (bozuk._ham ||= []).push(ham);
  kayit.yaz(CIZIM_BOZUK_ANAHTARI, bozuk);
  kayit.yaz(CIZIM_ANAHTARI, {});
  return {};
})();

function cizimBozukOku() {
  const b = kayit.oku(CIZIM_BOZUK_ANAHTARI);
  return b && typeof b === "object" && !Array.isArray(b) ? b : {};
}

// Her kayıttan sonra geri alma geçmişi haber alır (js/cizim/geri-al.js; yoksa atlanır).
const cizimKaydet = () => {
  kayit.yaz(CIZIM_ANAHTARI, cizim.depo);
  if (typeof cizimGecmisi === "object") guvenli("geri-al", cizimGecmisi.degisti)();
};
// Etkin çizim listesinin depodaki anahtarı: parite; çizim sekmesi (js/sekme.js) açıksa "parite~sekme".
function cizimAnahtariBul() {
  if (typeof cizimAnahtari !== "function") return durum.parite;
  try { return cizimAnahtari() || durum.parite; } catch (e) { hataBildir("sekme", e); return durum.parite; }
}
function cizimler() {
  const k = cizimAnahtariBul();
  return Array.isArray(cizim.depo[k]) ? cizim.depo[k] : (cizim.depo[k] = []);
}
// Etkin listenin yerine yenisini koyar (silme).
const cizimListesiYaz = (liste) => { cizim.depo[cizimAnahtariBul()] = liste; };
const seciliCizim = () => cizimler().find((c) => c.id === cizim.secili && !cizimGizliMi(c)) || null;

// ─── Gizle / kilitle (Tur 8) ─────────────────────────────────────────────────
// ayar.cizimGizli ve ayar.cizimKilitli: yalnızca "cizim" grubundaki çizimleri etkiler; "islem" grubu
// (Long/Short) her zaman görünür ve çalışır. Alanlar yoksa kapalı sayılır (eski depo); kapatılınca silinir.
// Çizimin kendi `kilitli` alanı ayrıdır ve her zaman geçerlidir.
const cizimGrubuMu = (c) => cizim.turler[c?.tur]?.grup !== "islem";
const cizimlerGizli = () => ayar.cizimGizli === true;
const cizimlerKilitli = () => ayar.cizimKilitli === true;
// Kör seans (js/kor.js) başlamadan önce var olan çizimler de gizlidir: eski çizim "burada bulundum" diye ele verir.
const cizimZamanListesiGecerli = (v) => Array.isArray(v) && v.every((zd) => typeof zd === "string" && Object.hasOwn(ZD, zd));
const cizimGizliMi = (c) => (typeof korGizli === "function" && korGizli(c)) ||
  (cizimGrubuMu(c) && (cizimlerGizli() || c?.gizli === true ||
  (cizimZamanListesiGecerli(c?.zdGorunur) && !c.zdGorunur.includes(durum.zd))));
const cizimAdi = (c) => (typeof c.ad === "string" && c.ad.trim().slice(0, 60)) || cizim.turler[c.tur]?.ad || c.tur;

function cizimDegisti() {
  cizimKaydet();
  yenidenCiz();
}

function cizimKilidiDegistir(c) {
  if (!cizimGrubuMu(c) || !cizimler().includes(c)) return;
  if (c.kilitli) delete c.kilitli; else c.kilitli = true;
  cizimDegisti();
}

function cizimKopyasi(c) {
  return c && cizimGrubuMu(c) ? { ...stilKopya(c), id: yeniId() } : null;
}

function cizimCogalt(c) {
  const yeni = cizimKopyasi(c);
  if (!yeni || !durum.mumlar?.length || cizimlerGizli()) return;
  const p = yHesapla(yeni.n[0].p);
  const dp = p == null ? 0 : (mumSerisi.coordinateToPrice(p + 12) ?? yeni.n[0].p) - yeni.n[0].p;
  yeni.n = yeni.n.map((n) => ({ t: dizidenZamana(zamandanDizi(n.t) + 3), p: n.p + dp }));
  cizimler().push(yeni);
  cizim.secili = yeni.id;
  cizimDegisti();
}

function cizimSirala(c, one) {
  const liste = cizimler();
  if (!cizimGrubuMu(c) || !liste.includes(c)) return;
  const sirali = liste.filter(cizimGrubuMu).filter((x) => x !== c);
  if (one) sirali.push(c); else sirali.unshift(c);
  let i = 0;
  cizimListesiYaz(liste.map((x) => cizimGrubuMu(x) ? sirali[i++] : x));
  cizimDegisti();
}
// Taşınamaz/boyutlandırılamaz: çizimin kendi kilidi ya da genel kilit.
const cizimKilitliMi = (c) => !!c?.kilitli || (cizimlerKilitli() && cizimGrubuMu(c));

// Tur 45: "Çizim modunda kal" (ayar.cizimdeKal). Açıkken bir çizim bitince araç seçili kalır, sıradaki çizim hemen
// başlar (js/cizim/fare.js cizimBitti); Long/Short her zaman imlece döner. Alan yoksa kapalı.
const cizimdeKalir = () => ayar.cizimdeKal === true;
function cizimdeKalAyarla(acik) {
  acik = !!acik;
  if (cizimdeKalir() === acik) return;
  if (acik) ayar.cizimdeKal = true; else delete ayar.cizimdeKal;
  ayarKaydet();
  cizimDugmeleriniGuncelle();
}

function cizimDugmeleriniGuncelle() {
  for (const [kimlik, acik] of [["#cizim-gizle", cizimlerGizli()], ["#cizim-kilit", cizimlerKilitli()], ["#cizimde-kal", cizimdeKalir()]]) {
    const b = document.querySelector(kimlik);
    if (!b) continue;
    b.classList.toggle("aktif", acik);
    b.setAttribute("aria-pressed", String(acik));
  }
}
function cizimGizle(acik) {
  acik = !!acik;
  if (cizimlerGizli() === acik) return;
  if (acik) ayar.cizimGizli = true; else delete ayar.cizimGizli;
  ayarKaydet();
  if (acik) {
    // Gizlenen çizim seçili kalmasın; üzerinde durulan da bırakılır.
    const s = cizimler().find((c) => c.id === cizim.secili);
    if (s && cizimGrubuMu(s)) cizim.secili = null;
    cizim.uzerinde = null;
  }
  cizimDugmeleriniGuncelle();
  yenidenCiz();
}
function cizimKilitle(acik) {
  acik = !!acik;
  if (cizimlerKilitli() === acik) return;
  if (acik) ayar.cizimKilitli = true; else delete ayar.cizimKilitli;
  ayarKaydet();
  cizimDugmeleriniGuncelle();
  yenidenCiz();
}

// ─── Doğrulama ───────────────────────────────────────────────────────────────
// Depodan okunan çizim geçerli mi: türü kayıtlı, kimliği var, noktaları sonlu { t, p }. Tür kendi
// kuralını dogrula(c) ile verebilir (pozisyon: üç nokta).
const cizimNoktasiGecerli = (n) => !!n && Number.isFinite(n.t) && Number.isFinite(n.p);
function cizimGecerli(c) {
  if (!c || typeof c !== "object" || c.id == null) return false;
  const tur = cizim.turler[c.tur];
  if (!Object.hasOwn(cizim.turler, c.tur)) return false;
  if (!Array.isArray(c.n) || !c.n.length || !c.n.every(cizimNoktasiGecerli)) return false;
  if (typeof tur.dogrula === "function") return !!tur.dogrula(c);
  return c.n.length >= (tur.nokta === 1 ? 1 : 2);
}

// Bütün araç dosyaları yüklendikten sonra, ilk "kurulum" olayında bir kez çalışır. Geçersiz çizimler
// (bilinmeyen tür, bozuk nokta) depodan ayıklanır: bozuk bir kayıt her karede hata vermesin, sayfa açılsın.
// Ayıklananlar SİLİNMEZ, "bozuk" anahtarına (parite başına) taşınır. Bir aracın dosyası bir açılışta
// yüklenemediyse çizimleri de oraya gider; sonraki açılışta araç yerindeyse geri alınırlar.
function cizimleriDogrula() {
  const bozuk = cizimBozukOku();
  let depoDegisti = false, bozukDegisti = false;
  // Önce geri alma: daha önce ayıklanmış ama artık geçerli olanlar.
  for (const [parite, liste] of Object.entries(bozuk)) {
    if (parite === "_ham" || !Array.isArray(liste)) continue;
    const donen = liste.filter((c) => guvenli("cizim", cizimGecerli, false)(c));
    if (!donen.length) continue;
    const hedef = Array.isArray(cizim.depo[parite]) ? cizim.depo[parite] : (cizim.depo[parite] = []);
    for (const c of donen) if (!hedef.some((x) => x.id === c.id)) hedef.push(c);
    bozuk[parite] = liste.filter((c) => !donen.includes(c));
    if (!bozuk[parite].length) delete bozuk[parite];
    depoDegisti = bozukDegisti = true;
  }
  // Ayıklama.
  let ayiklanan = 0;
  for (const [parite, liste] of Object.entries(cizim.depo)) {
    if (!Array.isArray(liste)) {
      (bozuk[parite] ||= []).push(liste);
      delete cizim.depo[parite];
      ayiklanan++; depoDegisti = bozukDegisti = true;
      continue;
    }
    const gecerli = liste.filter((c) => guvenli("cizim", cizimGecerli, false)(c));
    if (gecerli.length === liste.length) continue;
    (bozuk[parite] ||= []).push(...liste.filter((c) => !gecerli.includes(c)));
    ayiklanan += liste.length - gecerli.length;
    cizim.depo[parite] = gecerli;
    depoDegisti = bozukDegisti = true;
  }
  if (bozukDegisti) {
    if (Object.keys(bozuk).length) kayit.yaz(CIZIM_BOZUK_ANAHTARI, bozuk);
    else { try { localStorage.removeItem(CIZIM_BOZUK_ANAHTARI); } catch { /* önemsiz */ } }
  }
  if (depoDegisti) cizimKaydet();
  if (ayiklanan) {
    console.warn(`[cizim] ${ayiklanan} geçersiz çizim ayıklandı; "${CIZIM_BOZUK_ANAHTARI}" anahtarında duruyor.`);
    bildir(`${ayiklanan} çizim okunamadı ve ayrıldı (silinmedi); öbür çizimler yerinde.`, "warning");
  }
}

// ─── Tür çağrıları: hata yalıtımı ────────────────────────────────────────────
// Bir türün işlevi (ciz, isabet, tutamaklar, eksen, olcek, …) hata verirse yalnızca o çizim o çağrıda
// atlanır. Aynı çizim aynı işlevde art arda CIZIM_HATA_SINIRI kez hata verirse o oturumda kapatılır
// (çizilmez, tıklanmaz) ve bir kez bildirilir. Yalnızca bellekte işaretlenir, depoya yazılmaz: çizim
// yerinde durur, sayfa yenilenince yeniden denenir.
const CIZIM_HATA_SINIRI = 3;
const cizimHataSayisi = new Map(); // "id|işlev" → art arda hata sayısı
const cizimKapali = new Set();     // bu oturumda kapatılan çizimlerin id'leri

function cizimHatasi(c, islev, hata) {
  const anahtar = `${c.id}|${islev}`, sayi = (cizimHataSayisi.get(anahtar) || 0) + 1;
  cizimHataSayisi.set(anahtar, sayi);
  if (sayi < CIZIM_HATA_SINIRI) { console.warn(`[${c.tur}] ${islev}:`, hata); return; }
  if (cizimKapali.has(c.id)) return;
  cizimKapali.add(c.id);
  if (cizim.secili === c.id) cizim.secili = null;
  if (cizim.uzerinde === c.id) cizim.uzerinde = null;
  hataBildir(c.tur, new Error(`Bir çizim (${cizim.turler[c.tur]?.ad || c.tur}) ${islev} sırasında art arda hata verdi; bu oturumda atlanıyor. (${hata?.message || hata})`));
}

// c'nin türündeki işlevi korumalı çağırır: turCagir(c, "isabet", null, x, y) = tur.isabet(c, x, y).
// İşlev yoksa, çizim kapalıysa ya da hata verirse `yedek` döner.
function turCagir(c, islev, yedek, ...args) {
  const tur = cizim.turler[c.tur], f = tur?.[islev];
  if (typeof f !== "function" || cizimKapali.has(c.id)) return yedek;
  try {
    const s = f.call(tur, c, ...args);
    if (cizimHataSayisi.size) cizimHataSayisi.delete(`${c.id}|${islev}`);
    return s;
  } catch (e) {
    cizimHatasi(c, islev, e);
    return yedek;
  }
}

// ─── Koordinat çevirileri ────────────────────────────────────────────────────
// Zaman → dizi indeksi (durum.mumlar'daki sıra, kesirli): zamanın düştüğü mumun indeksi + mum
// içindeki oran. Bütün diziye bakılır, grafiğe verilen pencereye değil: pencerenin dışındaki bir
// zaman da doğru yere düşer. Veride nadir boşluklar var (ör. 24.03.2023 12:30–14:00 UTC, Binance
// işlemleri durdurdu); boşluğa düşen bir zaman sonraki mumu geçmesin diye oran 1'de kesilir.
// Açılmamış mumların yalnızca zaman damgası kullanılır, fiyatı değil; geleceğe dair bilgi sızmaz.
function zamandanDizi(t) {
  const m = durum.mumlar, sure = ZD[durum.zd], son = m.length - 1;
  if (t <= m[0][0]) return (t - m[0][0]) / sure;
  if (t >= m[son][0]) return son + (t - m[son][0]) / sure;
  let lo = 0, hi = son;
  while (lo < hi) { const o = (lo + hi + 1) >> 1; if (m[o][0] <= t) lo = o; else hi = o - 1; }
  return lo + Math.min(1, (t - m[lo][0]) / sure);
}
function dizidenZamana(j) {
  const m = durum.mumlar, sure = ZD[durum.zd], son = m.length - 1;
  const i = Math.floor(j);
  if (i < 0) return m[0][0] + j * sure;
  if (i > son) return m[son][0] + (j - son) * sure;
  return m[i][0] + (j - i) * sure;
}
const xHesapla = (t) => diziX(zamandanDizi(t));
const yHesapla = (p) => mumSerisi.priceToCoordinate(p);
function noktaBul(x, y) {
  const j = xtenDizi(x);
  const p = mumSerisi.coordinateToPrice(y);
  return j == null || p == null ? null : { t: dizidenZamana(j), p };
}
const cizimMiknatisModu = () => ["zayif", "guclu"].includes(ayar.miknatis) ? ayar.miknatis : "kapali";
function cizimMiknatisNoktasi(x, y, n, ctrl) {
  const tercih = cizimMiknatisModu();
  const mod = ctrl ? (tercih === "kapali" ? "zayif" : "kapali") : tercih;
  if (!n || mod === "kapali") return n;
  const j = xtenDizi(x);
  if (j == null || j < 0 || j > durum.i) return n;
  const mum = durum.mumlar[j];
  if (!mum) return n;
  let enYakin = mod === "zayif" ? 10 : Infinity, fiyat = n.p;
  for (let k = 1; k <= 4; k++) {
    const py = yHesapla(mum[k]);
    if (py == null || !Number.isFinite(py)) continue;
    const uzaklik = Math.abs(py - y);
    if (uzaklik <= enYakin) { enYakin = uzaklik; fiyat = mum[k]; }
  }
  return fiyat === n.p ? n : { t: n.t, p: fiyat };
}
// Serbest çizim (fırça) için noktaBul'un muma YAPIŞMAYAN hâli: x'in mum içindeki yeri kesirli zamana çevrilir.
// coordinateToLogical tam mum döndürür; komşu mumların merkezleri arasından kesir bulunur (diziX'in tersi).
function serbestNoktaBul(x, y) {
  const olcek = grafik.timeScale(), l = olcek.coordinateToLogical(x), p = mumSerisi.coordinateToPrice(y);
  if (l == null || p == null) return null;
  const xa = olcek.logicalToCoordinate(l), xb = olcek.logicalToCoordinate(l + 1);
  const ek = xa == null || xb == null || xb === xa ? 0 : (x - xa) / (xb - xa);
  return { t: dizidenZamana(mantiksaldanDiziye(l + ek)), p };
}
const fiyatYaz = (p) => mumSerisi.priceFormatter().format(p);
const uzaklik = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Bir noktanın yatay bir parçaya (x1..x2, y) uzaklığı.
function parcayaYakin(x, y, x1, x2, yy) {
  const [a, b] = x1 < x2 ? [x1, x2] : [x2, x1];
  return x >= a - YAKINLIK && x <= b + YAKINLIK && Math.abs(y - yy) <= YAKINLIK;
}

// Tutamak: c.n[ti]'nin zamanında ve c.n[pi]'nin fiyatında durur; ti ya da pi null ise o yönde iki
// noktanın ortasında (kenar tutamağı).
const tut = (c, ti, pi) => ({
  ti, pi,
  t: ti != null ? c.n[ti].t : (c.n[0].t + c.n[1].t) / 2,
  p: pi != null ? c.n[pi].p : (c.n[0].p + c.n[1].p) / 2,
});

// ─── Stil ────────────────────────────────────────────────────────────────────
// Bir çizimin stili üç katmandan gelir, sonraki öncekini ezer:
//   türün varsayilanStil'i  →  ayar.stil[tur] (kullanıcının "bundan sonra böyle başlasın" dediği)  →  c.stil
// Ortak alan adları: renk, kalinlik (piksel), cizgi ("duz" | "kesik" | "nokta"), dolgu (renk),
// dolguSaydamlik (0–1: 0 görünmez, 1 dolu). Araca özel alanlar serbesttir (Fibonacci: seviyeler, fiyat, …).
// Renkler "#rrggbb" yazılır; saydamlık ayrı alandır.
// Türün stilAlanlari listesi ([{ alan, tip, ad?, saydamlik? }, …]) stil arayüzünün (js/cizim/stil.js)
// hangi kontrolleri göstereceğini söyler; tip: "renk" | "dolgu" | "kalinlik" | "cizgi".
const stilKopya = (s) => (s && typeof s === "object" ? JSON.parse(JSON.stringify(s)) : {});
const stilNesnesi = (s) => (s && typeof s === "object" && !Array.isArray(s) ? s : null);
// ayar.stil / ayar.sablon: tür → değer. Depoda bozuk biçimde duruyorsa boş nesneyle başlanır.
function ayarBolumu(ad) {
  if (!stilNesnesi(ayar[ad])) ayar[ad] = {};
  return ayar[ad];
}

// Türün varsayılan stilinde renk "var(--m-…)" yazılabilir (Masa: çizimin varsayılan rengi temaya göre); o anki
// temadaki "#rrggbb" değerine çevrilir (js/grafik.js temaRengi). Kullanıcının kaydettiği renkler hep "#rrggbb"dir.
// Çözülmüş hâli tür ve tema başına bir kez kurulur (cizimStili fare gezerken her çizim için defalarca çağrılır).
const turStilBellek = new Map(); // "tur|tema" → { kaynak, stil }
function turVarsayilanStili(tur) {
  const v = cizim.turler[tur]?.varsayilanStil;
  if (!v) return {};
  const anahtar = `${tur}|${etkinTema()}`, b = turStilBellek.get(anahtar);
  if (b && b.kaynak === v) return b.stil;
  const s = {};
  for (const [k, d] of Object.entries(v)) s[k] = temaRengi(d);
  turStilBellek.set(anahtar, { kaynak: v, stil: s });
  return s;
}
const cizimAralik = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const CIZIM_STIL_KURALLARI = {
  saydamlik: (v) => cizimAralik(v, 0, 1),
  metinRenk: (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v),
  metinBoyut: (v) => Number.isInteger(v) && cizimAralik(v, 10, 28),
  metinHiza: (v) => ["sol", "orta", "sag"].includes(v),
  metinDikey: (v) => ["ust", "orta", "alt"].includes(v),
  ucSol: (v) => ["yok", "ok", "nokta"].includes(v),
  ucSag: (v) => ["yok", "ok", "nokta"].includes(v),
  ortaTip: (v) => ["duz", "kesik", "nokta"].includes(v),
  kose: (v) => Number.isInteger(v) && cizimAralik(v, 0, 24),
};
for (const alan of ["metinKalin", "metinItalik", "ortaNokta", "fiyatEtiketleri", "istFark", "istYuzde", "istMum", "istAci", "solaUzat"]) {
  CIZIM_STIL_KURALLARI[alan] = (v) => typeof v === "boolean";
}
function cizimStili(c) {
  const temel = turVarsayilanStili(c.tur), kullanici = stilNesnesi(stilNesnesi(ayar.stil)?.[c.tur]);
  const s = { ...temel, ...kullanici, ...stilNesnesi(c.stil) };
  for (const alan in s) {
    if (!Object.hasOwn(CIZIM_STIL_KURALLARI, alan)) continue;
    const kural = CIZIM_STIL_KURALLARI[alan];
    if (kural(s[alan])) continue;
    if (kural(kullanici?.[alan])) s[alan] = kullanici[alan];
    else if (kural(temel[alan])) s[alan] = temel[alan];
    else delete s[alan];
  }
  return s;
}

function cizimMetinFontu(stil, boyut = 12) {
  return (stil.metinItalik ? "italic " : "") + (stil.metinKalin ? "bold " : "") + (stil.metinBoyut ?? boyut) + "px " + YAZI_TIPI;
}

// Değişikliği c.stil'e işler, kaydeder, yeniden çizer.
function stilYaz(c, degisiklik) {
  c.stil = { ...stilNesnesi(c.stil), ...stilKopya(degisiklik) };
  cizimKaydet();
  yenidenCiz();
}

// "Bundan sonraki çizimler böyle başlasın": türün kullanıcı varsayılanı. Kendi stili (c.stil) olmayan
// mevcut çizimler de bunu izler.
function varsayilanStilYaz(tur, stil) {
  ayarBolumu("stil")[tur] = stilKopya(stil);
  ayarKaydet();
  yenidenCiz();
}
function varsayilanStilSifirla(tur) {
  delete ayarBolumu("stil")[tur];
  ayarKaydet();
  yenidenCiz();
}

// Şablonlar: tür başına adlı stiller, ayar.sablon[tur] = [{ ad, stil }, …]. Ad büyük/küçük harfe bakmadan
// tektir (Türkçe kurallarıyla): aynı adla kaydetmek eskisinin üstüne yazar.
const sablonAdiAyni = (a, b) => String(a).trim().toLocaleLowerCase("tr") === String(b).trim().toLocaleLowerCase("tr");
function sablonlar(tur) {
  const liste = stilNesnesi(ayar.sablon)?.[tur];
  return Array.isArray(liste) ? liste.filter((s) => s && typeof s.ad === "string" && stilNesnesi(s.stil)) : [];
}
function sablonKaydet(tur, ad, stil) {
  ad = String(ad ?? "").trim();
  if (!ad) return false;
  ayarBolumu("sablon")[tur] = [...sablonlar(tur).filter((s) => !sablonAdiAyni(s.ad, ad)), { ad, stil: stilKopya(stil) }];
  ayarKaydet();
  return true;
}
function sablonSil(tur, ad) {
  const onceki = sablonlar(tur), kalan = onceki.filter((s) => !sablonAdiAyni(s.ad, ad));
  if (kalan.length === onceki.length) return false;
  if (kalan.length) ayarBolumu("sablon")[tur] = kalan; else delete ayarBolumu("sablon")[tur];
  ayarKaydet();
  return true;
}
// Şablonu çizime uygular: c.stil şablonun kopyası olur. Şablon yoksa false.
function sablonUygula(c, ad) {
  const s = sablonlar(c.tur).find((x) => sablonAdiAyni(x.ad, ad));
  if (!s) return false;
  c.stil = stilKopya(s.stil);
  cizimKaydet();
  yenidenCiz();
  return true;
}

// Çizgi stilini canvas'a uygular: renk, kalınlık, düz/kesik/noktalı. ek: seçiliyken eklenen kalınlık.
// (Desenler bileşenlerdeki çizgi tipi seçicisinin örnekleriyle aynı.)
const CIZIM_CIZGI_DESENI = { duz: [], kesik: [6, 4], nokta: [1.5, 4] };
function cizgiUygula(ctx, stil, ek = 0) {
  ctx.globalAlpha = CIZIM_STIL_KURALLARI.saydamlik(stil.saydamlik) ? stil.saydamlik : 1;
  ctx.strokeStyle = stil.renk;
  ctx.lineWidth = (Number(stil.kalinlik) || 1) + ek;
  ctx.setLineDash(CIZIM_CIZGI_DESENI[stil.cizgi] || CIZIM_CIZGI_DESENI.duz);
  ctx.lineCap = stil.cizgi === "nokta" ? "round" : "butt";
}
// "#rrggbb" + saydamlık (0–1) → canvas'ın anladığı "rgba(…)".
function cizimRgba(hex, saydamlik) {
  const h = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim())?.[1];
  if (!h) return hex;
  const s = parseInt(h, 16);
  return `rgba(${s >> 16},${(s >> 8) & 255},${s & 255},${saydamlik})`;
}

olay.dinle("kurulum", (() => {
  let yapildi = false;
  return () => { if (!yapildi) { yapildi = true; cizimleriDogrula(); } };
})(), "cizim");

modulHazir("cizim");
