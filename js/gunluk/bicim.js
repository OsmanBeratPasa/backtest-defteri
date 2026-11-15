"use strict";

// Günlük sayfasının ortak biçim işlevleri ve küçük HTML parçaları (görünümler ve panel kullanır).
// Görünümler ve panel kipleri kendilerini gnKayit'a ekler; uygulama.js çizerken oradan çağırır ve her çağrıyı
// ayrı korur: bir görünüm hata verirse yalnızca o görünümün yerinde mesaj çıkar.

const gnKayit = { gorunum: {}, panel: {} };
// Sayfadaki bütün tıklamalar tek dinleyiciden geçer (uygulama.js): öğenin data-is değeri bu sözlükteki işi
// çağırır, iş (öğe, olay) alır. Her dosya kendi işlerini ekler; ad çakışmasın diye işler dosyaya göre adlanır.
// gnGirdiIsleri: data-girdi taşıyan kutuların "input" olayı (gün notu, haftalık değerlendirme, form).
const gnIsler = {};
const gnGirdiIsleri = {};

const GN_AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const GN_GUN_ADLARI = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const GN_GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const GN_IKI = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const GN_BIR = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const gnK = (s) => kacis(s);
const gnIsaret = (x) => (x > 0.004 ? "+" : x < -0.004 ? "−" : "");
function gnFmtTutar(x, isaretli = true) {
  if (x == null || !Number.isFinite(x)) return "—";
  return (isaretli ? gnIsaret(x) : x < 0 ? "−" : "") + GN_IKI.format(Math.abs(x)) + " " + gnDepo.ayar.paraBirimi;
}
const gnFmtYuzde = (x) => (x == null || !Number.isFinite(x) ? "—" : "%" + GN_BIR.format(x));
const gnFmtOran = (x) => (x == null ? "—" : "%" + Math.round(x * 100));
const gnFmtRR = (x) => (x == null || !Number.isFinite(x) ? "—" : GN_IKI.format(x));
function gnFmtSure(dk) {
  if (dk == null) return "—";
  if (dk < 60) return `${dk} dk`;
  const g = Math.floor(dk / 1440), sa = Math.floor((dk % 1440) / 60), d = dk % 60;
  if (g) return sa ? `${g} g ${sa} sa` : `${g} g`;
  return d ? `${sa} sa ${d} dk` : `${sa} sa`;
}
function gnFmtGun(gun, { yil = true } = {}) {
  const [y, a, d] = gun.split("-").map(Number);
  return `${d} ${GN_AYLAR[a - 1]}${yil ? " " + y : ""}`;
}
const gnGunAdi = (gun) => GN_GUN_ADLARI[gnHaftaGunu(gun)];
const gnFmtSaat = (z) => (z ? z.slice(11, 16) : "—");
const gnFmtZaman = (z) => (z ? `${gnFmtGun(gnGun(z))}, ${gnFmtSaat(z)}` : "—");
// Bu yılın tarihinde yıl yazılmaz (dar alanlar için).
const gnFmtZamanKisa = (z) => (z ? `${gnFmtGun(gnGun(z), { yil: z.slice(0, 4) !== gnBugun().slice(0, 4) })}, ${gnFmtSaat(z)}` : "—");
function gnFmtAy(ay) { const [y, a] = ay.split("-").map(Number); return `${GN_AYLAR[a - 1]} ${y}`; }
function gnFmtHafta(bas) {
  const bit = gnGunEkle(bas, 6);
  const [, a1, d1] = bas.split("-").map(Number), [y2, a2, d2] = bit.split("-").map(Number);
  return a1 === a2 ? `${d1}–${d2} ${GN_AYLAR[a2 - 1]} ${y2}` : `${d1} ${GN_AYLAR[a1 - 1]} – ${d2} ${GN_AYLAR[a2 - 1]} ${y2}`;
}
// "3 işlem, 1 açık" · hepsi açıksa "1 açık işlem".
const gnIslemSayisi = (toplam, acik) => (acik && acik === toplam ? `${acik} açık işlem` : acik ? `${toplam} işlem, ${acik} açık` : `${toplam} işlem`);
// Kâr/zarar sınıfı (renk yalnızca bunun için).
const gnRenk = (x) => (x == null ? "" : x > 0.004 ? "gn-art" : x < -0.004 ? "gn-eks" : "");

// Girdi kutusuna yazılacak sayı: Türkçe ondalık virgülle, binlik ayırıcısız, gereksiz sıfırsız.
function gnGirdiSayi(x, ondalik = 8) {
  if (x == null || !Number.isFinite(x)) return "";
  return String(Number(x.toFixed(ondalik))).replace(".", ",");
}
// Kutudan okunan sayı (boşsa null).
function gnOkuSayi(s) {
  if (!String(s ?? "").trim()) return null;
  const x = sayiOku(s);
  return Number.isFinite(x) ? x : NaN;
}

// ─── Strateji (Defter'le ortak liste) ────────────────────────────────────────
// Defter'in stratejileri ortak depodan (ortak.js, backtest-defteri-v1) yalnızca okunur; günlük oraya yazmaz.
function gnStratejiler() {
  try { return depoOku().stratejiler.filter((s) => s && typeof s.id === "string" && typeof s.ad === "string"); } catch { return []; }
}
function gnStratejiAdi(i) {
  if (i.stratejiId) {
    const s = gnStratejiler().find((x) => x.id === i.stratejiId);
    if (s) return s.ad;
  }
  return i.stratejiAd || "";
}
// Süzgeçteki seçenekler: Defter'in listesi + işlemlerde serbest yazılmış adlar. [{ anahtar, ad }]
function gnStratejiSecenekleri(islemler) {
  const l = gnStratejiler().map((s) => ({ anahtar: "id:" + s.id, ad: s.ad }));
  for (const i of islemler) {
    const a = gnStratejiAnahtari(i);
    if (a !== "yok" && !l.some((x) => x.anahtar === a)) l.push({ anahtar: a, ad: gnStratejiAdi(i) || "Silinmiş strateji" });
  }
  return l.sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
}

// ─── HTML parçaları ──────────────────────────────────────────────────────────
const gnYonEtiketi = (yon) => `<span class="gn-yon gn-yon-${yon}">${yon === "long" ? "Long" : "Short"}</span>`;

// R cetveli: işlemin planı ve sonucu tek bakışta. Ölçek bütün satırlarda aynı (−2R … +4R) ki satırlar
// alt alta karşılaştırılabilsin. Kırmızı bant stop (−1R → 0), yeşil bant hedef (0 → planlanan R:R), dikey çizgi
// gerçekleşen net R. Ölçeğin dışındaki değer kenara yapışır ve ok ucuyla gösterilir.
const GN_CETVEL = { min: -2, max: 4 };
function gnRCetveli(h, { buyuk = false } = {}) {
  const { min, max } = GN_CETVEL;
  const yer = (r) => ((Math.max(min, Math.min(max, r)) - min) / (max - min)) * 100;
  const sifir = yer(0);
  const hedef = h.planRR != null && h.planRR > 0 ? `<i class="gn-cetvel-hedef" style="left:${sifir}%;width:${yer(h.planRR) - sifir}%"></i>` : "";
  let isaret = "";
  if (h.netR != null) {
    const disari = h.netR > max ? " gn-cetvel-sag" : h.netR < min ? " gn-cetvel-sol" : "";
    isaret = `<i class="gn-cetvel-sonuc ${h.netR > 0.004 ? "gn-art-zemin" : h.netR < -0.004 ? "gn-eks-zemin" : "gn-notr-zemin"}${disari}" style="left:${yer(h.netR)}%"></i>`;
  }
  const baslik = `Stop −1R${h.planRR != null ? ", hedef " + fmtR(h.planRR) : ""}${h.netR != null ? ", sonuç " + fmtR(h.netR) : ", işlem açık"}`;
  return `<span class="gn-cetvel${buyuk ? " gn-cetvel-buyuk" : ""}${h.acik ? " gn-cetvel-acik" : ""}" role="img" aria-label="${gnK(baslik)}" title="${gnK(baslik)}">
    <i class="gn-cetvel-stop" style="left:${yer(-1)}%;width:${sifir - yer(-1)}%"></i>${hedef}
    <i class="gn-cetvel-sifir" style="left:${sifir}%"></i>${isaret}</span>`;
}

// Yazarken kaydetme: son tuştan `ms` sonra bir kez. Aynı anahtarla yeni çağrı öncekini erteler.
// gnErteleBitir() bekleyenlerin hepsini hemen çalıştırır (sayfa kapanırken, panel değişirken).
const gnBekleyen = new Map();
function gnErtele(anahtar, f, ms = 500) {
  clearTimeout(gnBekleyen.get(anahtar)?.z);
  const g = guvenli("gunluk", f);
  gnBekleyen.set(anahtar, { f: g, z: setTimeout(() => { gnBekleyen.delete(anahtar); g(); }, ms) });
}
function gnErteleBitir() {
  for (const [a, b] of [...gnBekleyen]) { clearTimeout(b.z); gnBekleyen.delete(a); b.f(); }
}
window.addEventListener("beforeunload", () => gnErteleBitir());

// Görünümün çizilemediği yerdeki mesaj.
const gnHataKutusu = (ne) =>
  `<div class="gn-hata-kutusu">${gnK(ne)} çizilemedi. Kayıtların yerinde; sayfayı yenilemeyi dene, ayrıntı konsolda (F12).</div>`;

modulHazir("gunluk-bicim");
