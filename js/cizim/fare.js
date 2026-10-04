"use strict";

// Çizimlerde fare ve klavye: araç seçme, yeni çizim oluşturma, seçme, sürükleme, silme.
// js/cizim/katman.js'ten sonra yüklenir.
//
// Yeni çizim, seçili aracın türüne (cizim.turler[ad]) göre oluşur:
//   baslat(n, x, y) varsa   çizimi tür kendisi başlatır (pozisyon)
//   nokta: 1                tek tıkta çizim eklenir
//   nokta: 2                ilk tık/basış ilk nokta; ikinci nokta sürükleyip bırakınca ya da ikinci tıkta
//   nokta: "cok"            köşe köşe (aşağıda "Köşe köşe çizim")
// Sürükleme: tutulan yer (isabetBul) bir tutamaksa o nokta, gövdeyse bütün çizim taşınır; her adımda
// türün surukleSonrasi(c)'si, bırakınca birakinca(c)'si çağrılır.
//
// Yalıtım: dinleyiciler dinle() ile korunur; tür işlevleri turCagir ile. Herhangi bir parça hata verince
// ("hata" olayı) etkileşim toparlanır: grafik hiçbir hatadan sonra kilitli kalmaz (aşağıda "Toparlama").

const kap = $("#grafik");

// Grafiğin kendi kaydırma/yakınlaştırmasını, çizim yaparken ve sürüklerken kapatırız;
// yoksa kutu çizmek için fareyi sürüklemek grafiği de kaydırırdı.
let grafikEtkilesimAcik = true;
function grafikEtkilesimi(acik) {
  grafikEtkilesimAcik = !!acik;
  grafik.applyOptions({ handleScroll: acik, handleScale: acik });
}

function fareKonumu(e) {
  const r = kap.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
// Fiyat ekseninin üstüne tıklamaları yok say (orası grafik alanı değil).
const alanIcinde = (x) => x <= grafik.timeScale().width();

// Tıklanan yerdeki çizimi ve tutulan yeri bul. Sıra: seçili çizimin tutamakları, sonra en üstteki
// çizimden başlayarak her çizimin tutamakları ve kendisi. Böylece seçmeden de köşeden tutulabilir.
function isabetBul(x, y) {
  const tutamakta = (c) => {
    if (c.kilitli) return null;
    const h = tutamakKonumlari(c).find((h) => h.x != null && h.y != null && uzaklik(x, y, h.x, h.y) <= TUTAMAK_YAKINLIK);
    return h ? { c, tutamak: { ti: h.ti, pi: h.pi } } : null;
  };
  const s = seciliCizim();
  const sHit = s && tutamakta(s);
  if (sHit) return sHit;
  const liste = cizimler();
  for (let k = liste.length - 1; k >= 0; k--) {
    const c = liste[k];
    if (!cizim.turler[c.tur] || cizimKapali.has(c.id)) continue;
    const hit = tutamakta(c);
    if (hit) return hit;
    const i = turCagir(c, "isabet", null, x, y);
    if (i) return { c, tutamak: i };
  }
  return null;
}

// Tutulan yere göre imleç: köşe çapraz ok, kenar yatay ya da dikey ok, gövde dört yönlü ok.
function imlecSekli(hit) {
  if (!hit) return "";
  if (hit.c.kilitli) return "pointer";
  const h = hit.tutamak;
  if (h === "govde") return cizim.turler[hit.c.tur].govdeSabit ? "pointer" : "move";
  if (cizim.turler[hit.c.tur].tutamakImleci) return cizim.turler[hit.c.tur].tutamakImleci;
  if (h.ti == null) return "ns-resize";
  if (h.pi == null) return "ew-resize";
  // Köşe: karşı köşeye göre hangi çapraz olduğu (zaman sağa, fiyat yukarı artar)
  const c = hit.c, dx = c.n[h.ti].t - (c.n[1 - h.ti]?.t ?? 0), dy = c.n[h.pi].p - (c.n[1 - h.pi]?.p ?? 0);
  return (dx > 0) === (dy > 0) ? "nesw-resize" : "nwse-resize";
}

function aracSec(ad) {
  if (ad !== "imlec" && !cizim.turler[ad]) ad = "imlec"; // kayıtlı olmayan araç seçilemez
  if (ad !== "imlec") secimIptal();
  cizim.arac = ad;
  cizim.yapim = null;
  grafikEtkilesimi(ad === "imlec");
  kap.style.cursor = ad === "imlec" ? "" : "crosshair";
  document.querySelectorAll("#araclar [data-arac]").forEach((b) => b.classList.toggle("aktif", b.dataset.arac === ad));
  yenidenCiz();
}

dinle(kap, "pointerdown", (e) => {
  // Menüde ya da tarih kutusunda kalan klavye odağını al; yoksa Delete ve oklar oraya gider.
  if (document.activeElement?.closest?.("input, select, textarea, button")) document.activeElement.blur();
  if (e.button !== 0 || !durum.mumlar || durum.secim) return;
  const { x, y } = fareKonumu(e);
  if (!alanIcinde(x)) return;
  const n = noktaBul(x, y);
  if (!n) return;

  // Bir çizim aracı seçiliyse: yeni çizim
  if (cizim.arac !== "imlec") {
    const tur = cizim.turler[cizim.arac];
    if (!tur) { aracSec("imlec"); return; }
    if (typeof tur.baslat === "function") { tur.baslat(n, x, y); return; }
    if (tur.nokta === "cok") { koseEkle(n, x, y); yenidenCiz(); return; }
    if (tur.nokta === 1) {
      const c = { id: yeniId(), tur: cizim.arac, n: [n] };
      cizimler().push(c);
      cizim.secili = c.id;
      cizimKaydet();
      aracSec("imlec");
      return;
    }
    if (!cizim.yapim) {
      // İlk nokta. İkinci nokta ya sürükleyip bırakınca ya da ikinci tıklamada konur.
      cizim.yapim = { c: { id: yeniId(), tur: cizim.arac, n: [n, { ...n }] }, basX: x, basY: y };
      grafikEtkilesimi(false);
    } else {
      yapimiBitir(n);
    }
    yenidenCiz();
    return;
  }

  // İmleç: seç ya da sürüklemeye başla
  const hit = isabetBul(x, y);
  if (hit) {
    cizim.secili = hit.c.id;
    if (hit.c.kilitli || (hit.tutamak === "govde" && cizim.turler[hit.c.tur].govdeSabit)) { yenidenCiz(); return; }
    cizim.surukle = { c: hit.c, tutamak: hit.tutamak, bas: n, kopya: hit.c.n.map((p) => ({ ...p })), isaretci: e.pointerId };
    grafikEtkilesimi(false);
    kap.setPointerCapture(e.pointerId);
  } else {
    cizim.secili = null;
  }
  yenidenCiz();
}, "fare");

function yapimiBitir(n) {
  const c = cizim.yapim.c;
  c.n[1] = n;
  cizimler().push(c);
  cizim.secili = c.id;
  cizimKaydet();
  aracSec("imlec");
}

// ─── Köşe köşe çizim ("cok": polyline) ───────────────────────────────────────
// İlk tıklama: c.n = [köşe, fareyi izleyen nokta]. Sonraki her tıklama izleyen noktanın yerine
// köşeyi koyar ve arkasına yeni bir izleyen nokta ekler. Bitirme: çift tık (dblclick), Enter, Esc
// ya da ilk köşeye tıklama (şekli kapatır). Sürükle-bırak burada bir şey bitirmez.
const ilkKoseyeYakin = (c, x, y) => {
  const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p);
  return x0 != null && y0 != null && uzaklik(x, y, x0, y0) <= TUTAMAK_YAKINLIK;
};

function koseEkle(n, x, y) {
  if (!cizim.yapim) {
    cizim.yapim = { c: { id: yeniId(), tur: cizim.arac, n: [n, { ...n }] }, cok: true };
    grafikEtkilesimi(false);
    return;
  }
  const c = cizim.yapim.c, sayi = c.n.length - 1; // kesinleşmiş köşe sayısı
  // Mumlara yapışmış hâliyle son köşeden en fazla 5 piksel uzakta: çift tıkın ikinci basışı (ya da
  // yanlışlıkla ikinci tıklama). Köşe eklenmez; çift tıkla bitirmeyi dblclick olayı yapar. Tarayıcı
  // ikinci basışta bunun çift tık olacağını henüz söylemez, bu yüzden konuma bakılır. Kapatmadan
  // önce bakılır: ilk köşenin yanına çift tıklamak yozlaşmış bir kapalı şekil üretmesin.
  const son = c.n[sayi - 1];
  if (uzaklik(xHesapla(son.t), yHesapla(son.p), xHesapla(n.t), yHesapla(n.p)) <= 5) return;
  // İlk köşeye tıklandı: şekli kapat. Kapalı bir şekil en az üç köşe ister; daha azında bu
  // tıklama sıradan bir köşedir.
  if (sayi >= 3 && ilkKoseyeYakin(c, x, y)) return cokluBitir(true);
  c.n[sayi] = n;
  c.n.push({ ...n });
}

// Köşe köşe çizimi bitirir: izleyen nokta atılır. 2 köşeden azsa hiçbir şey kaydedilmez (iptal).
function cokluBitir(kapat) {
  const c = cizim.yapim.c;
  c.n.pop();
  if (kapat) c.kapali = true; else delete c.kapali;
  if (c.n.length >= 2) {
    cizimler().push(c);
    cizim.secili = c.id;
    cizimKaydet();
  }
  aracSec("imlec");
}

dinle(kap, "pointermove", (e) => {
  if (!durum.mumlar || durum.secim) return;
  const { x, y } = fareKonumu(e);
  const n = noktaBul(x, y);

  if (cizim.yapim?.cok && n) {
    // Fare (en az üç köşe varken) ilk köşenin üstündeyse önizleme ona yapışır ve şekil kapalı,
    // dolgulu görünür: tıklamanın şekli kapatacağını önceden gösterir.
    const c = cizim.yapim.c, sayi = c.n.length - 1;
    const kapanir = sayi >= 3 && ilkKoseyeYakin(c, x, y);
    c.n[sayi] = kapanir ? { ...c.n[0] } : n;
    if (kapanir) c.kapali = true; else delete c.kapali;
    yenidenCiz();
    return;
  }
  if (cizim.yapim && n) { cizim.yapim.c.n[1] = n; yenidenCiz(); return; }

  if (cizim.surukle && n) {
    const s = cizim.surukle, c = s.c;
    if (s.tutamak === "govde") {
      // Bütün çizimi kaydır: zamanı mum (dizi indeksi) farkı kadar, fiyatı fiyat farkı kadar.
      const dj = zamandanDizi(n.t) - zamandanDizi(s.bas.t), dp = n.p - s.bas.p;
      c.n = s.kopya.map((p) => ({ t: dizidenZamana(zamandanDizi(p.t) + dj), p: p.p + dp }));
    } else {
      const { ti, pi } = s.tutamak;
      if (ti != null) c.n[ti].t = n.t;
      if (pi != null) c.n[pi].p = n.p;
    }
    turCagir(c, "surukleSonrasi");
    yenidenCiz();
    return;
  }

  if (cizim.arac === "imlec") {
    const hit = isabetBul(x, y);
    kap.style.cursor = imlecSekli(hit);
    const uzerinde = hit?.c.id ?? null;
    if (uzerinde !== cizim.uzerinde) { cizim.uzerinde = uzerinde; yenidenCiz(); }
  }
}, "fare");

dinle(kap, "pointerleave", () => {
  if (cizim.uzerinde && !cizim.surukle) { cizim.uzerinde = null; yenidenCiz(); }
}, "fare");

dinle(kap, "pointerup", (e) => {
  if (cizim.yapim) {
    if (cizim.yapim.cok) return; // köşe köşe çizimde fareyi bırakmak bir şey bitirmez
    // Sürükle-bırak ile çizildiyse burada bitir; tıklandıysa (fare kıpırdamadıysa) ikinci tıklamayı bekle.
    const { x, y } = fareKonumu(e);
    if (uzaklik(x, y, cizim.yapim.basX, cizim.yapim.basY) > 5) {
      const n = noktaBul(x, y);
      if (n) yapimiBitir(n);
    }
    return;
  }
  if (cizim.surukle) {
    const c = cizim.surukle.c;
    cizim.surukle = null;
    turCagir(c, "birakinca");
    cizimKaydet();
    grafikEtkilesimi(cizim.arac === "imlec");
    yenidenCiz();
  }
}, "fare");

// ─── Klavye ──────────────────────────────────────────────────────────────────
// Köşe köşe çizilirken: Esc en az 2 köşe varsa bitirir, yoksa iptal eder; Enter bitirir.
// Yazı kutusundayken ve açık bir bileşen (açılır kutu, pencere) varken çalışmaz: tuş oraya aittir.
dinle(document, "keydown", (e) => {
  if (e.target.closest?.("input, select, textarea") || bilesenAcik()) return;
  const cok = !!cizim.yapim?.cok;
  if (e.key === "Escape") {
    if (cok) return cokluBitir(false);
    cizim.secili = null;
    aracSec("imlec");
  } else if (e.key === "Enter" && cok) {
    e.preventDefault();
    cokluBitir(false);
  } else if ((e.key === "Delete" || e.key === "Backspace") && cizim.secili) {
    e.preventDefault();
    // Köşe köşe çizilirken önceki seçili çizim hâlâ seçili kalır; "son köşeyi geri al" sanılıp
    // basılan Backspace onu sessizce silmesin.
    if (!cok) cizimSil(seciliCizim());
  }
}, "fare");

// ─── Silme ───────────────────────────────────────────────────────────────────
// Delete tuşu, sağ tık ve çubuktaki Sil düğmesi buraya gelir. Tür kendi kuralını ekleyebilir:
// silmeOnayi(c) → soru metni (onay istenir) ya da null; silinince(c) → temizlik (pozisyon aracı).
function cizimSil(c) {
  if (!c) return;
  const soru = turCagir(c, "silmeOnayi", null);
  if (soru && !confirm(soru)) return;
  cizim.depo[durum.parite] = cizimler().filter((x) => x.id !== c.id);
  if (cizim.secili === c.id) cizim.secili = null;
  cizimKaydet();
  turCagir(c, "silinince");
  yenidenCiz();
}

// Çift tık: köşe köşe çizim sürüyorsa onu bitirir (ikinci basış köşe eklemedi, bkz. koseEkle);
// değilse türün ayarı varsa (Fibonacci) ayar penceresi açılır.
dinle(kap, "dblclick", (e) => {
  if (cizim.yapim?.cok && !durum.secim) return cokluBitir(false);
  const { x, y } = fareKonumu(e);
  const hit = durum.mumlar && !durum.secim && isabetBul(x, y);
  if (hit) turCagir(hit.c, "ayarlar");
}, "fare");

// Sağ tık: altındaki çizimi siler. Çizim yoksa tarayıcının menüsü açılmasın, o kadar.
dinle(kap, "contextmenu", (e) => {
  e.preventDefault();
  if (!durum.mumlar || cizim.yapim || cizim.surukle || durum.secim) return;
  const { x, y } = fareKonumu(e);
  const hit = isabetBul(x, y);
  if (hit) cizimSil(hit.c);
}, "fare");

// ─── Toparlama ───────────────────────────────────────────────────────────────
// Sayfanın herhangi bir parçası hata verdiğinde çağrılır ("hata" olayı). Yarım kalmış sürükleme ya da
// oluşturma bırakılır (sürüklenen çizim sürükleme başındaki yerine döner), araç imlece döner, grafiğin
// kaydırma/yakınlaştırması açılır, imleç sıfırlanır. Amaç: hata fare basılıyken ya da bir araç seçiliyken
// olduysa grafik kilitli (kaydırılamaz) kalmasın. Yarım iş yoksa hiçbir şeye dokunulmaz.
let toparlaniyor = false;
function etkilesimiToparla() {
  if (toparlaniyor) return;
  if (!cizim.surukle && !cizim.yapim && cizim.arac === "imlec" && grafikEtkilesimAcik) return;
  toparlaniyor = true;
  try {
    const s = cizim.surukle;
    if (s) {
      s.c.n = s.kopya;
      try { kap.releasePointerCapture(s.isaretci); } catch { /* yakalama zaten bırakılmış */ }
    }
    cizim.surukle = null;
    cizim.yapim = null;
    cizim.arac = "imlec";
    grafikEtkilesimi(true);
    kap.style.cursor = "";
    document.querySelectorAll("#araclar [data-arac]").forEach((b) => b.classList.toggle("aktif", b.dataset.arac === "imlec"));
    yenidenCiz();
  } catch (e) {
    console.error("[fare] toparlama", e);
    try { grafik.applyOptions({ handleScroll: true, handleScale: true }); grafikEtkilesimAcik = true; } catch { /* yapılacak bir şey yok */ }
  } finally {
    toparlaniyor = false;
  }
}
olay.dinle("hata", etkilesimiToparla, "fare");

// Veri baştan kurulunca seçim ve yarım çizim bırakılır.
olay.dinle("kurulum", () => { cizim.secili = null; cizim.yapim = null; yenidenCiz(); }, "fare");
// Replay başlangıcı seçilirken çizim aracı imlece döner (yarım çizim ilk tıklamayı yutmasın).
olay.dinle("baslangicSecimi", () => aracSec("imlec"), "fare");

modulHazir("fare");
