"use strict";

// Çizimlerde fare ve klavye: araç seçme, yeni çizim oluşturma, seçme, sürükleme, silme.
// js/cizim/katman.js'ten sonra yüklenir.
//
// Yeni çizim, seçili aracın türüne (cizim.turler[ad]) göre oluşur:
//   baslat(n, x, y) varsa   çizimi tür kendisi başlatır (pozisyon)
//   nokta: 1                tek tıkta çizim eklenir
//   nokta: 2                ilk tık/basış ilk nokta; ikinci nokta sürükleyip bırakınca ya da ikinci tıkta
//   nokta: "cok"            köşe köşe (aşağıda "Köşe köşe çizim"); türde enCok varsa o kadar köşede kendiliğinden
//                           biter, enAz varsa ondan az köşeyle bitirilemez (Trend tabanlı Fibonacci uzatması: 3 ve 3)
//   nokta: "serbest"        fırça: basılı tutup sürüklenen yol (aşağıda "Serbest çizim"); bitince türün olusunca(c)'si
// Sürükleme: tutulan yer (isabetBul) bir tutamaksa o nokta, gövdeyse bütün çizim taşınır; her adımda
// türün surukleSonrasi(c)'si, bırakınca birakinca(c)'si çağrılır.
//
// Türün bu dosyada kullanılan kancaları (hepsi isteğe bağlı; tanımları js/cizim/cekirdek.js turEkle'de):
//   baslat, nokta, isabet, tutamaklar, tutamakImleci, govdeSabit, surukleSonrasi, birakinca,
//   silmeOnayi, silinince, ayarlar
// ve E2b'de eklenenler:
//   ciftTik(c, x, y, tutamak) → true   çizime çift tıklandı (tutamak: isabetBul'un bulduğu yer, "govde" ya da
//                                      { ti, pi }). Tür çizimi değiştirdiyse true döner: çizim seçilir,
//                                      kaydedilir, yeniden çizilir ve ayarlar(c) AÇILMAZ. Yoksa/false ise
//                                      eskisi gibi ayarlar(c) çağrılır. (Polyline: kenara çift tık köşe ekler.)
//   tutamakSil(c, tutamak) → true      çizim seçiliyken ve fare bir tutamağının üstündeyken Delete/Backspace'e
//                                      basıldı. Tür o tutamağı (köşeyi) sildiyse true döner: çizim kaydedilir.
//                                      Yoksa/false ise eskisi gibi çizimin tamamı silinir.
//
// Çizim bitince imlece dönülür; "Çizim modunda kal" açıksa (Tur 45, cizimdeKalir) araç seçili kalır (cizimBitti).
// İmleç dışında çizim oluşturmayan bir araç daha var: silgi (Tur 45). Tıklanan çizimi siler (aşağıda "Silgi").
//
// Grafiğin kendi kaydırma/yakınlaştırması (aşağıda "Grafik etkileşimi"): köşe köşe çizerken tümüyle açık,
// iki noktalı araçta yalnızca tekerlek, sürüklerken kapalı. Hiçbir yol grafiği kilitli bırakmaz.
//
// Hız: fare hareketi olayda değil, karede işlenir (kare başına en çok bir isabet taraması ve bir yeniden
// çizim; aşağıda "Fare hareketi").
//
// Yalıtım: dinleyiciler dinle() ile korunur; tür işlevleri turCagir ile. Herhangi bir parça hata verince
// ("hata" olayı) etkileşim toparlanır: grafik hiçbir hatadan sonra kilitli kalmaz (aşağıda "Toparlama").

const kap = $("#grafik");
const TIK_PAYI = 5; // basışla bırakış arasında fare bundan (piksel) az kaydıysa tıklamadır, çoksa sürükleme

// ─── Grafik etkileşimi ───────────────────────────────────────────────────────
// Grafiğin kendi kaydırma/yakınlaştırması üç kipte durur:
//   true        hepsi açık (imleç; köşe köşe çizim: sürükleme grafiği kaydırır, tıklama köşe ekler)
//   "tekerlek"  yalnızca tekerlek ve fiyat ekseni (iki noktalı araç: sürüklemek çizer, grafiği kaydırmaz)
//   false       hepsi kapalı (bir çizim sürüklenirken; tek tıklık ve kendi başlayan araç seçiliyken)
// Kip her zaman durumdan (cizim.surukle, cizim.arac) hesaplanır: etkilesimiAyarla(). Böylece bir yol
// kipi kapatıp açmayı unutamaz.
let grafikEtkilesimAcik = true;
function grafikEtkilesimi(kip) {
  grafikEtkilesimAcik = kip === true;
  if (kip === "tekerlek") {
    grafik.applyOptions({
      handleScroll: { mouseWheel: true, pressedMouseMove: false, horzTouchDrag: false, vertTouchDrag: false },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: { time: false, price: true }, axisDoubleClickReset: { time: false, price: true } },
    });
  } else {
    grafik.applyOptions({ handleScroll: !!kip, handleScale: !!kip });
  }
}
const cokTuru = (ad) => cizim.turler[ad]?.nokta === "cok" && typeof cizim.turler[ad].baslat !== "function";
// Çizim oluşturmayan araçlar (js/cizim/cubuk.js "İmleçler" kategorisi): imleç ve silgi. İkisinde de grafik kaydırılır.
const OZEL_ARACLAR = new Set(["imlec", "silgi"]);
function etkilesimKipi() {
  if (cizim.surukle) return false;
  if (OZEL_ARACLAR.has(cizim.arac) || cokTuru(cizim.arac)) return true;
  const tur = cizim.turler[cizim.arac];
  if (tur?.nokta === "serbest") return "tekerlek"; // sürüklemek çizer, tekerlek yakınlaştırır
  return tur && tur.nokta === 2 && typeof tur.baslat !== "function" ? "tekerlek" : false;
}
const etkilesimiAyarla = () => grafikEtkilesimi(etkilesimKipi());

function fareKonumu(e) {
  const r = kap.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
// Fiyat ekseninin üstüne tıklamaları yok say (orası grafik alanı değil).
const alanIcinde = (x) => x <= grafik.timeScale().width();
// Mumların çizildiği alanın yüksekliği (altındaki zaman ekseni hariç).
const alanYuksekligi = () => kap.clientHeight - grafik.timeScale().height();

// Tıklanan yerdeki çizimi ve tutulan yeri bul. Sıra: seçili çizimin tutamakları, sonra en üstteki
// çizimden başlayarak her çizimin tutamakları ve kendisi. Böylece seçmeden de köşeden tutulabilir.
function isabetBul(x, y) {
  const tutamakta = (c) => {
    if (cizimKilitliMi(c)) return null;
    const h = tutamakKonumlari(c).find((h) => h.x != null && h.y != null && uzaklik(x, y, h.x, h.y) <= TUTAMAK_YAKINLIK);
    return h ? { c, tutamak: { ti: h.ti, pi: h.pi } } : null;
  };
  const s = seciliCizim();
  const sHit = s && tutamakta(s);
  if (sHit) return sHit;
  const liste = cizimler();
  for (let k = liste.length - 1; k >= 0; k--) {
    const c = liste[k];
    if (!cizim.turler[c.tur] || cizimKapali.has(c.id) || cizimGizliMi(c)) continue; // gizli çizim tıklanmaz
    const hit = c === s ? null : tutamakta(c); // seçilinin tutamaklarına yukarıda bakıldı
    if (hit) return hit;
    const i = turCagir(c, "isabet", null, x, y);
    if (i) return { c, tutamak: i };
  }
  return null;
}

// Tutulan yere göre imleç: köşe çapraz ok, kenar yatay ya da dikey ok, gövde dört yönlü ok.
function imlecSekli(hit) {
  if (!hit) return "";
  if (cizimKilitliMi(hit.c)) return "pointer";
  const h = hit.tutamak;
  if (h === "govde") return cizim.turler[hit.c.tur].govdeSabit ? "pointer" : "move";
  if (cizim.turler[hit.c.tur].tutamakImleci) return cizim.turler[hit.c.tur].tutamakImleci;
  if (h.ti == null) return "ns-resize";
  if (h.pi == null) return "ew-resize";
  // Köşe: karşı köşeye göre hangi çapraz olduğu (zaman sağa, fiyat yukarı artar)
  const c = hit.c, dx = c.n[h.ti].t - (c.n[1 - h.ti]?.t ?? 0), dy = c.n[h.pi].p - (c.n[1 - h.pi]?.p ?? 0);
  return (dx > 0) === (dy > 0) ? "nesw-resize" : "nwse-resize";
}

// Silginin imleci: sayfanın iki temasında da görünsün diye beyaz dolgulu, siyah kenarlı silgi; ucu sol altta.
const SILGI_IMLECI = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 20 20'>" +
  "<path d='M3.9 11.9l7.4-7.4a1.5 1.5 0 012.1 0l2.9 2.9a1.5 1.5 0 010 2.1l-6.4 6.4a2 2 0 01-1.4.6H7.4a2 2 0 01-1.4-.6L3.9 14a1.5 1.5 0 010-2.1z' fill='white' stroke='black' stroke-width='1.2' stroke-linejoin='round'/>" +
  "<path d='M7.2 8.6l5 5' stroke='black' stroke-width='1.2'/></svg>")}") 5 15, pointer`;
const aracImleci = (ad) => (ad === "imlec" ? "" : ad === "silgi" ? SILGI_IMLECI : "crosshair");

// Araç seçer. Seçili araç değişince "arac" olayı yayılır (ad): araç sütunu düğmesini ve menüsünü işaretler.
function aracSec(ad) {
  if (!OZEL_ARACLAR.has(ad) && !cizim.turler[ad]) ad = "imlec"; // kayıtlı olmayan araç seçilemez
  // Köşe köşe çizim sürerken aynı araç yeniden seçilirse (kısayoluna yeniden basmak) yarım çizim atılmaz.
  const suruyor = ad === cizim.arac && !!cizim.yapim?.cok;
  if (ad !== "imlec") secimIptal();
  // Gizliyken bir çizim aracı seçilirse çizimler yeniden görünür (yeni çizim görünmez kalmasın).
  if (!OZEL_ARACLAR.has(ad) && cizimlerGizli() && cizim.turler[ad].grup !== "islem") {
    cizimGizle(false);
    bildir("Çizimler yeniden gösterildi.", "info");
  }
  cizim.arac = ad;
  if (!suruyor) yapimiBirak();
  cokBasis = null;
  silgiBasis = null;
  etkilesimiAyarla();
  kap.style.cursor = aracImleci(ad);
  document.querySelectorAll("#araclar [data-arac]").forEach((b) => b.classList.toggle("aktif", b.dataset.arac === ad));
  olay.yay("arac", ad);
  yenidenCiz();
}

// Çizim bitti (eklendi ya da yetersiz köşeyle atıldı). "Çizim modunda kal" açıksa ve çizim Long/Short değilse araç
// seçili kalır: yarım çizim bırakılır, sıradaki tıklama yeni çizimi başlatır. Değilse imlece dönülür.
function cizimBitti(c) {
  if (cizimdeKalir() && cizim.turler[c?.tur]?.grup !== "islem" && cizim.arac === c?.tur) {
    yapimiBirak();
    cokBasis = null;
    etkilesimiAyarla();
    yenidenCiz();
    return;
  }
  aracSec("imlec");
}

// Yarım çizimi atar (iki noktalıda basılı fare yakalanmışsa bırakır).
function yapimiBirak() {
  const y = cizim.yapim;
  cizim.yapim = null;
  if (y?.isaretci != null) { try { kap.releasePointerCapture(y.isaretci); } catch { /* yakalama zaten bırakılmış */ } }
}

// Köşe köşe çizimde basılan yer: köşe basınca değil, fare kıpırdamadan BIRAKILINCA eklenir (basıp
// sürüklemek grafiği kaydırır). { x, y }
let cokBasis = null;
// Silgi de böyle: basılan yer, bırakınca (fare kıpırdamadıysa) oradaki çizim silinir. { x, y }
let silgiBasis = null;

// Ekrandaki açıyı en yakın 45° adımına oturt; zaman kesirli olabilir.
function fareAciliNokta(c, sabit, x, y, n, shift) {
  if (!shift || !cizimGrubuMu(c) || cizim.turler[c.tur]?.nokta !== 2) return n;
  const ax = xHesapla(sabit.t), ay = yHesapla(sabit.p);
  if (ax == null || ay == null) return n;
  const dx = x - ax, dy = y - ay;
  const aci = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4;
  const ux = Math.cos(aci), uy = Math.sin(aci);
  const boy = dx * ux + dy * uy;
  return serbestNoktaBul(ax + boy * ux, ay + boy * uy) || n;
}
const fareMiknatisNoktasi = (x, y, n, ctrl) => typeof cizimMiknatisNoktasi === "function"
  ? cizimMiknatisNoktasi(x, y, n, ctrl) : n;

dinle(kap, "pointerdown", (e) => {
  hareketiIsle();
  // Menüde ya da tarih kutusunda kalan klavye odağını al; yoksa Delete ve oklar oraya gider.
  if (document.activeElement?.closest?.("input, select, textarea, button")) document.activeElement.blur();
  if (e.button !== 0 || !durum.mumlar || durum.secim) return;
  const { x, y } = fareKonumu(e);
  if (!alanIcinde(x)) return;
  let n = noktaBul(x, y);
  if (!n) return;

  // Silgi: bırakınca silinir (aşağıda pointerup); basıp sürüklemek grafiği kaydırır.
  if (cizim.arac === "silgi") { silgiBasis = { x, y }; return; }

  // Bir çizim aracı seçiliyse: yeni çizim
  if (cizim.arac !== "imlec") {
    const tur = cizim.turler[cizim.arac];
    if (!tur) { aracSec("imlec"); return; }
    if (typeof tur.baslat === "function") { tur.baslat(n, x, y); return; }
    if (tur.nokta === "serbest") {
      if (y > alanYuksekligi()) return; // zaman ekseni çizim yeri değil
      const s = serbestNoktaBul(x, y);
      if (!s) return;
      cizim.yapim = { c: { id: yeniId(), tur: cizim.arac, n: [s] }, serbest: true, isaretci: e.pointerId, son: { x, y } };
      try { kap.setPointerCapture(e.pointerId); } catch { /* yakalanamadıysa bırakış grafiğin içinde beklenir */ }
      yenidenCiz();
      return;
    }
    if (tur.nokta === "cok") {
      // Zaman ekseninden tutup sürüklemek grafiği sıkıştırır; orası köşe yeri değildir.
      cokBasis = y <= alanYuksekligi() ? { x, y } : null;
      return;
    }
    n = fareMiknatisNoktasi(x, y, n, e.ctrlKey);
    if (tur.nokta === 1) {
      const c = { id: yeniId(), tur: cizim.arac, n: [n] };
      cizimler().push(c);
      cizim.secili = c.id;
      cizimKaydet();
      cizimBitti(c);
      return;
    }
    if (!cizim.yapim) {
      // İlk nokta. İkinci nokta ya sürükleyip bırakınca ya da ikinci tıklamada konur. Fare yakalanır:
      // sürüklerken grafiğin (hatta pencerenin) dışında bırakılırsa da bırakış buraya gelir ve çizim biter.
      const c = { id: yeniId(), tur: tur.hedefTur || cizim.arac, n: [n, { ...n }] };
      if (tur.baslangicStil) c.stil = stilKopya(tur.baslangicStil);
      cizim.yapim = { c, basX: x, basY: y, isaretci: e.pointerId };
      try { kap.setPointerCapture(e.pointerId); } catch { /* yakalanamadıysa bırakış grafiğin içinde beklenir */ }
    } else {
      yapimiBitir(fareAciliNokta(cizim.yapim.c, cizim.yapim.c.n[0], x, y, n, e.shiftKey));
    }
    yenidenCiz();
    return;
  }

  // İmleç: seç ya da sürüklemeye başla
  const hit = isabetBul(x, y);
  if (hit) {
    cizim.secili = hit.c.id;
    const kopyala = e.ctrlKey && hit.tutamak === "govde" && cizimGrubuMu(hit.c) && !cizimlerKilitli();
    if (!kopyala && (cizimKilitliMi(hit.c) || (hit.tutamak === "govde" && cizim.turler[hit.c.tur].govdeSabit))) { yenidenCiz(); return; }
    cizim.surukle = { c: hit.c, tutamak: kopyala ? "govde" : hit.tutamak, bas: n,
      kopya: hit.c.n.map((p) => ({ ...p })), isaretci: e.pointerId, kopyala, x, y };
    etkilesimiAyarla();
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
  cizimBitti(c);
}

// ─── Köşe köşe çizim ("cok": polyline) ───────────────────────────────────────
// TradingView'deki gibi. cizim.yapim = { c, cok: true, parite, tik }; c.n = [köşeler…, fareyi izleyen nokta].
//   tıklama (basıp kıpırdamadan bırakma)   köşe ekler
//   basıp sürükleme, tekerlek              grafiği kaydırır/yakınlaştırır; köşeler zamana ve fiyata bağlı,
//                                          yerlerinde kalır; önizleme çizgisi fareyi izler
//   son köşeye yeniden tıklama, çift tık,
//   Enter, sağ tık                         bitirir (2 köşeden azsa: çift tık/son köşe yok sayılır, Enter ve
//                                          sağ tık iptal eder)
//   ilk köşeye tıklama (en az 3 köşe)      şekli kapatır ve bitirir
//   Backspace, Ctrl+Z                      son köşeyi geri alır; tek köşe varken çizimi atar (araç seçili kalır)
//   Esc                                    çizimi atar, imlece döner
// Çizim sürerken zaman dilimi değişirse yarım çizim korunur (köşeler zamana bağlı); parite değişirse atılır.
const ilkKoseyeYakin = (c, x, y) => {
  const x0 = xHesapla(c.n[0].t), y0 = yHesapla(c.n[0].p);
  return x0 != null && y0 != null && uzaklik(x, y, x0, y0) <= TUTAMAK_YAKINLIK;
};
// İki nokta ekranda (mumlara yapışmış hâlleriyle) aynı yerde mi.
const ayniYer = (a, b) => uzaklik(xHesapla(a.t), yHesapla(a.p), xHesapla(b.t), yHesapla(b.p)) <= TIK_PAYI;
// Türün köşe sınırları: en az (bitirmek için; varsayılan 2) ve en çok (o kadar köşede kendiliğinden biter; yoksa sınırsız).
const cokEnAz = (c) => Math.max(2, Number(cizim.turler[c.tur]?.enAz) || 2);
const cokEnCok = (c) => Number(cizim.turler[c.tur]?.enCok) || Infinity;
// Çift tıkla biten çizimin ardından gelen dblclick olayı başka bir şey yapmasın diye bitiş anı tutulur.
let cokBitisZamani = -Infinity;

function koseEkle(n, x, y) {
  if (!cizim.yapim) {
    cizim.yapim = { c: { id: yeniId(), tur: cizim.arac, n: [n, { ...n }] }, cok: true, parite: durum.parite, tik: { x, y } };
    return;
  }
  const yapim = cizim.yapim, c = yapim.c, sayi = c.n.length - 1; // kesinleşmiş köşe sayısı
  delete c.kapali; // önizleme ilk köşeye yapışmış olabilir; kapanıp kapanmadığına aşağıda bakılır
  // Önceki tıklamanın hemen yanına (ekranda) tıklandı: çift tıkın ikinci tıkı olabilir (aşağıda dblclick).
  const yanYana = uzaklik(x, y, yapim.tik.x, yapim.tik.y) <= TIK_PAYI;
  yapim.tik = { x, y };
  yapim.ciftAdayi = false;
  // Son köşenin üstüne tıklandı: çizim biter (çift tıkın ikinci tıkı da buraya düşer; tarayıcının çift tık
  // süresine bağlı değildir, yavaş çift tık da bitirir). Tek köşe varken yok sayılır.
  if (ayniYer(c.n[sayi - 1], n)) {
    if (sayi >= cokEnAz(c)) cokluBitir(false); else c.n[sayi] = n;
    return;
  }
  // İlk köşeye tıklandı: şekli kapat. Kapalı bir şekil en az üç köşe ister; daha azında bu
  // tıklama sıradan bir köşedir.
  if (sayi >= 3 && cokEnCok(c) === Infinity && ilkKoseyeYakin(c, x, y)) return cokluBitir(true);
  c.n[sayi] = n;
  c.n.push({ ...n });
  // Köşe sınırına ulaşıldı (Fibonacci uzatması: üçüncü nokta): çizim kendiliğinden biter.
  if (sayi + 1 >= cokEnCok(c)) return cokluBitir(false);
  // Tıklama öncekinin yanında ama komşu muma yapıştı: çift tıksa bu köşe fazladır, dblclick geri alır.
  yapim.ciftAdayi = yanYana;
}

// Köşe köşe çizimi bitirir: izleyen nokta atılır. Türün en az köşesinden (varsayılan 2) azsa hiçbir şey
// kaydedilmez (iptal).
function cokluBitir(kapat) {
  const c = cizim.yapim.c;
  c.n.pop();
  if (kapat) c.kapali = true; else delete c.kapali;
  if (c.n.length >= cokEnAz(c)) {
    cizimler().push(c);
    cizim.secili = c.id;
    cizimKaydet();
  }
  cizim.yapim = null;
  cokBitisZamani = performance.now();
  cizimBitti(c);
}

// Son köşeyi geri alır. Tek köşe varken çizimi atar; araç seçili kalır (baştan başlanabilsin).
function koseGeriAl() {
  const c = cizim.yapim.c;
  if (c.n.length <= 2) { cizim.yapim = null; yenidenCiz(); return; }
  c.n.splice(c.n.length - 2, 1);
  delete c.kapali;
  cizim.yapim.ciftAdayi = false;
  onizlemeyiGuncelle();
  yenidenCiz();
}

// Önizleme noktasını (c.n'in sonu) farenin son yerine koyar. Fare (en az üç köşe varken) ilk köşenin
// üstündeyse önizleme ona yapışır ve şekil kapalı, dolgulu görünür: tıklamanın şekli kapatacağını
// önceden gösterir.
function onizlemeyiGuncelle() {
  if (!sonFare) return;
  const n = noktaBul(sonFare.x, sonFare.y);
  if (!n) return;
  const c = cizim.yapim.c, sayi = c.n.length - 1;
  const kapanir = sayi >= 3 && cokEnCok(c) === Infinity && ilkKoseyeYakin(c, sonFare.x, sonFare.y);
  c.n[sayi] = kapanir ? { ...c.n[0] } : fareMiknatisNoktasi(sonFare.x, sonFare.y, n, sonFare.ctrl);
  if (kapanir) c.kapali = true; else delete c.kapali;
}

// ─── Serbest çizim ("serbest": fırça) ─────────────────────────────────────────
// Basınca başlar, fare basılıyken her hareket bir nokta ekler (ekranda son noktadan SERBEST_ADIM pikselden az
// kıpırdadıysa eklenmez; hızlı farede tarayıcının birleştirdiği ara konumlar da alınır), bırakınca biter.
// Noktalar muma yapışmaz (serbestNoktaBul). Tek tık (iki noktadan az) bir şey çizmez, araç seçili kalır.
// Bitince türün olusunca(c)'si çağrılır (fırça noktaları sadeleştirir), çizim seçilir, imlece dönülür.
const SERBEST_ADIM = 2;
function serbestEkle(x, y) {
  const yapim = cizim.yapim;
  if (!yapim?.serbest) return;
  ({ x, y } = alanaSikistir(x, y));
  if (uzaklik(x, y, yapim.son.x, yapim.son.y) < SERBEST_ADIM) return;
  const n = serbestNoktaBul(x, y);
  if (!n) return;
  yapim.c.n.push(n);
  yapim.son = { x, y };
}
function serbestBitir() {
  const c = cizim.yapim?.serbest ? cizim.yapim.c : null;
  if (!c) return;
  yapimiBirak();
  if (c.n.length < 2) { yenidenCiz(); return; }
  turCagir(c, "olusunca");
  cizimler().push(c);
  cizim.secili = c.id;
  cizimKaydet();
  cizimBitti(c);
}

// ─── Fare hareketi ───────────────────────────────────────────────────────────
// Hareket olayı yalnızca konumu yazar; iş (önizleme, sürükleme, isabet taraması, yeniden çizim) bir
// sonraki karede, kare başına en çok bir kez yapılır. Hızlı farede bir kareye birkaç olay düşer; hepsi
// için ayrı ayrı tarayıp çizmek boşunadır. Sıraya bağlı her şey (basış, bırakış, tuş, çift tık) önce
// bekleyen hareketi işler (hareketiIsle), yani hiçbir konum kaybolmaz.
let sonFare = null;          // farenin grafikteki son yeri { x, y, basili }; grafiğin dışındaysa null
let hareketBekliyor = false;
let uzerindekiIsabet = null; // imleçteyken farenin altındaki çizim ve yer (isabetBul'un sonucu)
let koseSilindi = false;     // az önce Delete ile bir köşe silindi; fare kıpırdayana kadar Delete bir şey silmez

function hareketiIsle() {
  if (!hareketBekliyor) return;
  hareketBekliyor = false;
  koseSilindi = false;
  if (!sonFare || !durum.mumlar || durum.secim) return;
  const { x, y, basili, shift, ctrl } = sonFare;

  if (cizim.yapim?.serbest) { yenidenCiz(); return; } // noktalar pointermove'da eklendi
  if (cizim.yapim?.cok) { onizlemeyiGuncelle(); yenidenCiz(); return; }
  const n = noktaBul(x, y);
  if (cizim.yapim && n) {
    cizim.yapim.c.n[1] = fareAciliNokta(cizim.yapim.c, cizim.yapim.c.n[0], x, y, fareMiknatisNoktasi(x, y, n, ctrl), shift);
    yenidenCiz();
    return;
  }

  if (cizim.surukle && n) {
    const s = cizim.surukle;
    if (s.kopyala && !s.asil) {
      if (uzaklik(x, y, s.x, s.y) <= TIK_PAYI) return;
      s.asil = s.c;
      s.c = cizimKopyasi(s.asil);
      delete s.c.kilitli;
      cizimler().push(s.c);
      cizim.secili = s.c.id;
    }
    const c = s.c;
    if (s.tutamak === "govde") {
      // Bütün çizimi kaydır: zamanı mum (dizi indeksi) farkı kadar, fiyatı fiyat farkı kadar.
      const dj = zamandanDizi(n.t) - zamandanDizi(s.bas.t), dp = n.p - s.bas.p;
      c.n = s.kopya.map((p) => ({ t: dizidenZamana(zamandanDizi(p.t) + dj), p: p.p + dp }));
    } else {
      const { ti, pi } = s.tutamak;
      const nokta = pi == null ? n : fareMiknatisNoktasi(x, y, n, ctrl);
      const hedef = ti != null && ti === pi && c.n.length === 2
        ? fareAciliNokta(c, s.kopya[1 - ti], x, y, nokta, shift) : nokta;
      if (ti != null) c.n[ti].t = hedef.t;
      if (pi != null) c.n[pi].p = hedef.p;
    }
    turCagir(c, "surukleSonrasi");
    yenidenCiz();
    return;
  }

  // İmleç ve silgi: farenin altındaki çizim (silgide silinecek olan). Düğme basılıyken (grafik kaydırılıyor) taranmaz.
  if (OZEL_ARACLAR.has(cizim.arac) && !basili && !cizim.surukle) {
    const hit = cizimler().length ? isabetBul(x, y) : null;
    uzerindekiIsabet = hit;
    kap.style.cursor = cizim.arac === "silgi" ? SILGI_IMLECI : imlecSekli(hit);
    const uzerinde = hit?.c.id ?? null;
    if (uzerinde !== cizim.uzerinde) { cizim.uzerinde = uzerinde; yenidenCiz(); }
  }
}
const hareketiPlanla = kareBirlestir("fare", hareketiIsle);

dinle(kap, "pointermove", (e) => {
  if (cizim.yapim?.serbest && e.buttons & 1) {
    const ara = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
    for (const o of ara.length ? ara : [e]) { const k = fareKonumu(o); serbestEkle(k.x, k.y); }
  }
  const { x, y } = fareKonumu(e);
  sonFare = { x, y, basili: e.buttons !== 0, shift: e.shiftKey, ctrl: e.ctrlKey };
  hareketBekliyor = true;
  hareketiPlanla();
}, "fare");

dinle(kap, "pointerleave", () => {
  hareketiIsle();
  sonFare = null;
  uzerindekiIsabet = null;
  if (cizim.uzerinde && !cizim.surukle) { cizim.uzerinde = null; yenidenCiz(); }
}, "fare");

// Köşe köşe çizerken grafik fare kıpırdamadan da kayabilir (tekerlek): önizleme noktası farenin altında kalsın.
grafik.timeScale().subscribeVisibleLogicalRangeChange(guvenli("fare", () => {
  if (cizim.yapim?.cok && sonFare) { hareketBekliyor = true; hareketiPlanla(); }
}));

// Verilen yeri mumların çizildiği alana sıkıştırır (fare grafiğin dışında bırakıldıysa).
const alanaSikistir = (x, y) => ({
  x: Math.max(0, Math.min(grafik.timeScale().width(), x)),
  y: Math.max(0, Math.min(alanYuksekligi(), y)),
});

dinle(kap, "pointerup", (e) => {
  hareketiIsle();
  if (silgiBasis) {
    // Silgi: kıpırdamadan bırakıldıysa tıklamadır, oradaki çizim silinir; sürüklendiyse grafik kaydırıldı.
    const b = silgiBasis, { x, y } = fareKonumu(e);
    silgiBasis = null;
    if (e.button !== 0 || cizim.arac !== "silgi" || !durum.mumlar || durum.secim || uzaklik(x, y, b.x, b.y) > TIK_PAYI) return;
    const hit = isabetBul(x, y);
    if (hit) cizimSil(hit.c);
    return;
  }
  if (cokBasis) {
    // Köşe köşe çizim: kıpırdamadan bırakıldıysa tıklamadır (köşe); sürüklendiyse grafik kaydırıldı.
    const b = cokBasis, { x, y } = fareKonumu(e);
    cokBasis = null;
    if (e.button !== 0 || !cokTuru(cizim.arac) || !durum.mumlar || durum.secim) return;
    if (uzaklik(x, y, b.x, b.y) > TIK_PAYI) return;
    const n = noktaBul(x, y);
    if (!n) return;
    koseEkle(fareMiknatisNoktasi(x, y, n, e.ctrlKey), x, y);
    if (cizim.yapim) yenidenCiz();
    return;
  }
  if (cizim.yapim?.serbest) {
    const { x, y } = fareKonumu(e);
    serbestEkle(x, y);
    serbestBitir();
    return;
  }
  if (cizim.yapim) {
    if (cizim.yapim.cok) return;
    // Sürükle-bırak ile çizildiyse burada bitir; tıklandıysa (fare kıpırdamadıysa) ikinci tıklamayı bekle.
    const { x, y } = fareKonumu(e);
    if (cizim.yapim.isaretci === e.pointerId && uzaklik(x, y, cizim.yapim.basX, cizim.yapim.basY) > TIK_PAYI) {
      const s = alanaSikistir(x, y), n = noktaBul(s.x, s.y), c = cizim.yapim.c;
      if (n) yapimiBitir(fareAciliNokta(c, c.n[0], s.x, s.y, fareMiknatisNoktasi(s.x, s.y, n, e.ctrlKey), e.shiftKey));
    }
    if (cizim.yapim) cizim.yapim.isaretci = null; // basış bitti; bundan sonraki bırakışlar çizimi bitirmez
    return;
  }
  surukleBitir();
}, "fare");

// Sürüklemeyi bitirir: çizim bırakıldığı yerde kalır ve kaydedilir.
function surukleBitir() {
  const s = cizim.surukle;
  if (!s) return;
  cizim.surukle = null;
  try { kap.releasePointerCapture(s.isaretci); } catch { /* yakalama zaten bırakılmış */ }
  if (!s.kopyala || s.asil) {
    turCagir(s.c, "birakinca");
    cizimKaydet();
  }
  etkilesimiAyarla();
  yenidenCiz();
}

// Bırakış hiç gelmeyebilir: pencere odağı kaybeder (Alt+Tab, başka pencere), tarayıcı işaretçiyi iptal
// eder ya da yakalamayı düşürür. O zaman sürükleme sahipsiz kalır (düğme basılı değilken çizim fareyi
// izlemeye devam eder, grafik kaydırılamaz). Bu üç durumda sürükleme bırakılmış sayılır.
function basisiBirak() {
  hareketiIsle();
  cokBasis = null;
  silgiBasis = null;
  if (cizim.yapim?.serbest) serbestBitir(); // fırça: o ana kadar çizilen kalır
  if (cizim.yapim && !cizim.yapim.cok) cizim.yapim.isaretci = null; // iki noktalı: ikinci tıklama beklenir
  surukleBitir();
}
dinle(kap, "pointercancel", basisiBirak, "fare");
dinle(kap, "lostpointercapture", () => { if (cizim.surukle) basisiBirak(); }, "fare");
dinle(window, "blur", basisiBirak, "fare");
// Grafiğin dışında bırakılan basış köşe sayılmaz (kap'taki dinleyiciden sonra çalışır).
dinle(window, "pointerup", () => { cokBasis = null; silgiBasis = null; }, "fare");

// ─── Klavye ──────────────────────────────────────────────────────────────────
// Köşe köşe çizilirken: Enter bitirir, Backspace ve Ctrl+Z son köşeyi geri alır, Esc çizimi atar.
// Yazı kutusundayken ve açık bir bileşen (açılır kutu, pencere) varken çalışmaz: tuş oraya aittir.
let fareCizimPanosi = null;
olay.dinle("kor", () => { fareCizimPanosi = null; }, "fare");
dinle(document, "keydown", (e) => {
  // Ok, F tuşları, Shift gibi bu dinleyicinin ilgilenmediği tuşlar hemen çıkar.
  if (e.key.length !== 1 && e.key !== "Escape" && e.key !== "Enter" && e.key !== "Delete" && e.key !== "Backspace") return;
  if (e.target.closest?.("input, select, textarea, [contenteditable]") || bilesenAcik() || document.querySelector("dialog[open]")) return;
  const tus = e.key?.toLowerCase();
  const eslesir = (id, ilk, ek, yedek) => typeof kisayolEslesir === "function" ? kisayolEslesir(e, id, ilk, ek) : yedek;
  const ctrl = e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey;
  const kopyala = eslesir("kopyala", "Ctrl+C", [], ctrl && tus === "c");
  const yapistir = eslesir("yapistir", "Ctrl+V", [], ctrl && tus === "v");
  const cogalt = eslesir("cogalt", "Ctrl+D", [], ctrl && tus === "d");
  if ((kopyala || yapistir || cogalt) && !cizim.yapim && !cizim.surukle) {
    if (kopyala && window.getSelection()?.toString()) return;
    const c = seciliCizim();
    if (yapistir && fareCizimPanosi && !(typeof korGizli === "function" && korGizli(fareCizimPanosi))) {
      e.preventDefault();
      if (!e.repeat) cizimCogalt(fareCizimPanosi);
    } else if (!yapistir && c && cizimGrubuMu(c)) {
      e.preventDefault();
      if (!e.repeat) {
        if (cogalt) cizimCogalt(c);
        else fareCizimPanosi = stilKopya(c);
      }
    }
    return;
  }
  hareketiIsle();
  const cok = !!cizim.yapim?.cok;
  const sil = eslesir("sil", "Delete", ["Backspace"], e.key === "Delete" || e.key === "Backspace");
  const geriAl = eslesir("geri", "Ctrl+Z", ["Meta+Z"], (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && tus === "z");
  if (e.key === "Escape") {
    cizim.secili = null;
    aracSec("imlec");
  } else if (cok && eslesir("bitir", "Enter", [], e.key === "Enter")) {
    e.preventDefault();
    cokluBitir(false);
  } else if (cok && (geriAl || (e.key === "Backspace" && sil))) {
    e.preventDefault();
    koseGeriAl();
  } else if (sil && cizim.secili) {
    e.preventDefault();
    // Köşe köşe çizilirken önceki seçili çizim hâlâ seçili kalır; Delete onu sessizce silmesin.
    // Az önce bir köşe silindiyse fare kıpırdayana kadar ikinci basış çizimin tamamını silmesin.
    if (cok || koseSilindi) return;
    const c = seciliCizim(), ust = uzerindekiIsabet;
    // Fare seçili çizimin bir tutamağının üstünde: tür o köşeyi silebiliyorsa yalnızca köşe silinir.
    if (c && !cizimKilitliMi(c) && ust?.c === c && ust.tutamak !== "govde" && turCagir(c, "tutamakSil", false, ust.tutamak) === true) {
      koseSilindi = true;
      uzerindekiIsabet = null;
      cizimKaydet();
      yenidenCiz();
      return;
    }
    cizimSil(c);
  }
}, "fare");

// ─── Silme ───────────────────────────────────────────────────────────────────
// Delete tuşu, sağ tık ve çubuktaki Sil düğmesi buraya gelir. Tür kendi kuralını ekleyebilir:
// silmeOnayi(c) → soru metni (onay istenir) ya da null; silinince(c) → temizlik (pozisyon aracı).
function cizimSil(c) {
  if (!c) return;
  // Genel kilit ya da çizimin kendi kilidi (cizimKilitliMi): "cizim" grubu silinmez. Pozisyonlar etkilenmez:
  // kapanmış Long/Short'un kendi `kilitli` alanı taşınmasını engeller, silinmesini değil (defter kaydı kalır).
  if (cizimGrubuMu(c) && cizimKilitliMi(c)) {
    bildir(cizimlerKilitli() ? "Çizimler kilitli: önce kilidi aç." : "Bu çizim kilitli: silinemez.", "warning");
    return;
  }
  const soru = turCagir(c, "silmeOnayi", null);
  if (soru && !confirm(soru)) return;
  cizimListesiYaz(cizimler().filter((x) => x.id !== c.id));
  if (cizim.secili === c.id) cizim.secili = null;
  if (uzerindekiIsabet?.c === c) uzerindekiIsabet = null;
  cizimKaydet();
  turCagir(c, "silinince");
  yenidenCiz();
}

// Çift tık. Köşe köşe çizim sürüyorsa bitirir (çoğu zaman ikinci tık son köşenin üstüne düşüp zaten
// bitirmiştir; düşmediyse, yani komşu muma yapışıp fazladan köşe olduysa, o köşe geri alınır).
// Değilse türün düzenleme kancası önce çalışır. Polyline'da ayarlar dişliden veya kapalı şeklin içinden açılır.
dinle(kap, "dblclick", (e) => {
  hareketiIsle();
  if (durum.secim) return;
  if (cizim.yapim?.cok) {
    const c = cizim.yapim.c;
    if (cizim.yapim.ciftAdayi && c.n.length > 2) c.n.splice(c.n.length - 2, 1);
    if (c.n.length - 1 >= cokEnAz(c)) cokluBitir(false);
    else { cizim.yapim.ciftAdayi = false; yenidenCiz(); }
    return;
  }
  if (performance.now() - cokBitisZamani < 700) return; // bu çift tık az önce bir çizimi bitirdi
  const { x, y } = fareKonumu(e);
  const hit = durum.mumlar && isabetBul(x, y);
  if (!hit) return;
  if (!cizimKilitliMi(hit.c) && turCagir(hit.c, "ciftTik", false, x, y, hit.tutamak) === true) {
    cizim.secili = hit.c.id;
    cizimKaydet();
    yenidenCiz();
    return;
  }
  if (hit.c.tur === "polyline" && (!hit.c.kapali || hit.tutamak !== "govde" || cizimKilitliMi(hit.c))) return;
  cizim.secili = hit.c.id;
  yenidenCiz();
  cizimAyarAc(hit.c, true);
}, "fare");

// Sağ tık köşe köşe çizimi bitirir. Diğer durumlarda menüyü ya da doğrudan silmeyi açar.
dinle(kap, "contextmenu", (e) => {
  e.preventDefault();
  hareketiIsle();
  if (!durum.mumlar || durum.secim) return;
  if (cizim.yapim?.cok) return cokluBitir(false);
  if (cizim.yapim || cizim.surukle) return;
  const { x, y } = fareKonumu(e);
  const hit = isabetBul(x, y);
  if (typeof sagMenuAc === "function" && (!hit || ayar.cizimSagTik === "menu")) {
    sagMenuAc(e, hit?.c, alanIcinde(x) && y <= alanYuksekligi() ? noktaBul(x, y) : null, xtenDizi(x));
    return;
  }
  if (hit) cizimSil(hit.c);
  // Boş yere sağ tık: grafik özelleştirme (js/grafik-ayar.js dinler).
  else olay.yay("bosSagTik", { x: e.clientX, y: e.clientY });
}, "fare");

// ─── Toparlama ───────────────────────────────────────────────────────────────
// Sayfanın herhangi bir parçası hata verdiğinde çağrılır ("hata" olayı). Yarım kalmış sürükleme ya da
// oluşturma bırakılır (sürüklenen çizim sürükleme başındaki yerine döner), araç imlece döner, grafiğin
// kaydırma/yakınlaştırması açılır, imleç sıfırlanır. Amaç: hata fare basılıyken ya da bir araç seçiliyken
// olduysa grafik kilitli (kaydırılamaz) kalmasın. Yarım iş yoksa hiçbir şeye dokunulmaz.
let toparlaniyor = false;
function etkilesimiToparla() {
  if (toparlaniyor) return;
  if (!cizim.surukle && !cizim.yapim && OZEL_ARACLAR.has(cizim.arac) && grafikEtkilesimAcik) return;
  toparlaniyor = true;
  try {
    const s = cizim.surukle;
    if (s) {
      if (s.asil) {
        cizimListesiYaz(cizimler().filter((c) => c !== s.c));
        cizim.secili = s.asil.id;
      } else s.c.n = s.kopya;
      try { kap.releasePointerCapture(s.isaretci); } catch { /* yakalama zaten bırakılmış */ }
    }
    cizim.surukle = null;
    yapimiBirak();
    cokBasis = null;
    silgiBasis = null;
    hareketBekliyor = false;
    cizim.arac = "imlec";
    grafikEtkilesimi(true);
    kap.style.cursor = "";
    document.querySelectorAll("#araclar [data-arac]").forEach((b) => b.classList.toggle("aktif", b.dataset.arac === "imlec"));
    olay.yay("arac", "imlec");
    yenidenCiz();
  } catch (e) {
    console.error("[fare] toparlama", e);
    try { grafik.applyOptions({ handleScroll: true, handleScale: true }); grafikEtkilesimAcik = true; } catch { /* yapılacak bir şey yok */ }
  } finally {
    toparlaniyor = false;
  }
}
olay.dinle("hata", etkilesimiToparla, "fare");

// Veri baştan kurulunca seçim ve yarım çizim bırakılır. Köşe köşe çizim, parite aynıysa (zaman dilimi
// değişti) korunur: köşeleri zamana ve fiyata bağlıdır, yeni zaman diliminde aynı yerde durur.
olay.dinle("kurulum", () => {
  cizim.secili = null;
  uzerindekiIsabet = null;
  cokBasis = null;
  if (!(cizim.yapim?.cok && cizim.yapim.parite === durum.parite && cizim.arac === cizim.yapim.c.tur)) yapimiBirak();
  yenidenCiz();
}, "fare");
// Replay başlangıcı seçilirken çizim aracı imlece döner (yarım çizim ilk tıklamayı yutmasın).
olay.dinle("baslangicSecimi", () => aracSec("imlec"), "fare");

modulHazir("fare");
