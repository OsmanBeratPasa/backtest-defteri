"use strict";

// Replay ekranı. Veri veri/<PARITE>_<ZD>.js dosyalarından gelir (veri_hazirla.py üretir).
// İki hâl var:
//  - Replay kapalı: bütün veri açık (durum.i = son mum), normal bir grafik gibi kaydırılır.
//  - Replay açık: yalnızca açılmış mumlar grafiğe verilebilir. durum.i'den sonraki mumlar bellekte
//    durur ama grafiğe hiç gönderilmez; sağa kaydırarak ya da yakınlaştırarak görülemez.
// Replay, "Replay" düğmesine basıp grafikte bir mum tıklanarak başlar (TradingView'deki gibi).
// Hız için grafiğe hiçbir zaman bütün dizi verilmez, ekranın çevresindeki bir "pencere" verilir;
// kaydırdıkça pencere kendiliğinden kayar (aşağıda "Pencere").

const LWC = LightweightCharts;
const ZD = { "15m": 900, "1h": 3600, "4h": 14400, "1D": 86400 }; // mum süresi, saniye
const KONUM_ANAHTARI = "backtest-replay-konum";
const GECMIS_MUM = 300; // veri başına yakın başlanırsa solda bırakılacak en az mum

const durum = {
  parite: "BTCUSDT",
  zd: "4h",
  mumlar: null, // seçili parite/zaman diliminin bütün mumları: [zaman, a, y, d, k, hacim]
  i: -1,        // açılmış son mumun indeksi (replay kapalıyken verinin son mumu)
  ofset: 0,     // grafiğe verilen ilk mumun dizi indeksi (bkz. "Pencere")
  bitis: -1,    // grafiğe verilen son mumun dizi indeksi; hiçbir zaman i'yi geçmez
  replay: false, // replay açık mı
  secim: false,  // "Replay"e basıldı, başlangıç mumu seçiliyor
  zamanlayici: null,
};

// Her yeni mum açıldığında, grafik yeniden kurulduğunda ve grafiğe verilen pencere kaydığında
// çağrılan işlevler. Göstergeler (gosterge.js), çizimler ve pozisyon kutusu kendilerini buraya kaydeder.
const dinleyiciler = { mum: [], kurulum: [], pencere: [] };
// Parite/zaman dilimi/başlangıç değişikliğini engelleyen koşullar (ör. açık işlem). Mesaj döndüren engeller.
const engeller = [];
function engelVar() {
  const mesaj = engeller.map((f) => f()).find(Boolean);
  if (mesaj) { bildir(mesaj, "warning"); durumYaz(); }
  return !!mesaj;
}
const yay = (olay) => dinleyiciler[olay].forEach((f) => f());

// ─── Grafik ──────────────────────────────────────────────────────────────────
// Renkler TradingView'in varsayılanları (sayfanın CSS'indeki paletle aynı); grafik kütüphanesi CSS
// değişkenlerini okuyamadığı için açık ve koyu tema ayrı ayrı yazılı. cizgi: ölçeklerin kenar çizgisi
// (sayfadaki 1 px ayırıcılarla aynı renk); arti: fare artısı; etiket: artının eksendeki etiketi.
const RENKLER = {
  light: { zemin: "#ffffff", yazi: "#131722", izgara: "#f0f3fa", cizgi: "#e0e3eb", arti: "#9598a1", etiket: "#131722",
           yukari: "#089981", asagi: "#f23645", hacimY: "rgba(8,153,129,.4)", hacimA: "rgba(242,54,69,.4)" },
  dark:  { zemin: "#131722", yazi: "#b2b5be", izgara: "#1e222d", cizgi: "#2a2e39", arti: "#758696", etiket: "#363a45",
           yukari: "#089981", asagi: "#f23645", hacimY: "rgba(8,153,129,.4)", hacimA: "rgba(242,54,69,.4)" },
};
// Sayfanın yazı tipi: TradingView gibi sistemin arayüz yazısı.
const YAZI_TIPI = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Ubuntu, sans-serif';
const renkler = () => RENKLER[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];

const grafik = LWC.createChart($("#grafik"), {
  autoSize: true,
  localization: { locale: "tr-TR", dateFormat: "dd.MM.yyyy" },
  crosshair: { mode: LWC.CrosshairMode.Normal },
  rightPriceScale: { borderVisible: true },
  timeScale: { borderVisible: true, timeVisible: true, secondsVisible: false, rightOffset: 15 },
});
const mumSerisi = grafik.addSeries(LWC.CandlestickSeries, { borderVisible: false });
mumSerisi.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.22 } });
const hacimSerisi = grafik.addSeries(LWC.HistogramSeries, {
  priceScaleId: "hacim", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false,
});
hacimSerisi.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

function temaUygula() {
  const r = renkler();
  grafik.applyOptions({
    layout: { background: { color: r.zemin }, textColor: r.yazi, fontSize: 12, fontFamily: YAZI_TIPI },
    grid: { vertLines: { color: r.izgara }, horzLines: { color: r.izgara } },
    rightPriceScale: { borderColor: r.cizgi },
    timeScale: { borderColor: r.cizgi },
    crosshair: { vertLine: { color: r.arti, labelBackgroundColor: r.etiket }, horzLine: { color: r.arti, labelBackgroundColor: r.etiket } },
  });
  mumSerisi.applyOptions({ upColor: r.yukari, downColor: r.asagi, wickUpColor: r.yukari, wickDownColor: r.asagi });
  if (durum.mumlar) goster();
}
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => setTimeout(temaUygula));

const mumNoktasi = (m) => ({ time: m[0], open: m[1], high: m[2], low: m[3], close: m[4] });
// r: tema renkleri; çok mum birden verilirken bir kez okunup geçirilir (her mumda DOM'dan okumasın).
const hacimNoktasi = (m, r = renkler()) => ({ time: m[0], value: m[5], color: m[4] >= m[1] ? r.hacimY : r.hacimA });

// ─── Pencere: grafiğe verilen dilim ve indeks çevirisi ───────────────────────
// Grafiğe durum.mumlar[ofset .. bitis] dilimi verilir. Grafik kütüphanesinin "mantıksal indeksi"
// bu dilimin içindeki sıradır: mantıksal 0 = dizideki ofset. Dizi indeksi ↔ mantıksal indeks
// çevirisi YALNIZCA buradaki fonksiyonlarda yapılır; kodun geri kalanı (çizimler, pozisyon kutusu,
// göstergeler, replay) hep dizi indeksiyle çalışır ve grafiğe bu fonksiyonlarla gider.
const dizidenMantiksal = (j) => j - durum.ofset;
const mantiksaldanDiziye = (l) => l + durum.ofset;
// Ekranda görünen aralık, dizi indeksiyle (kesirli); grafik henüz boyutlanmadıysa null.
function gorunenDizi() {
  const r = grafik.timeScale().getVisibleLogicalRange();
  return r ? { from: mantiksaldanDiziye(r.from), to: mantiksaldanDiziye(r.to) } : null;
}
// Dizi indeksiyle verilen aralığı ekrana getirir. Kütüphane bunu hemen değil, bir sonraki çizimde
// uygular; o zamana kadar okunan görünür aralık eskidir. Bu yüzden arada pencere denetlenmez
// (pencere yanlış görünüme göre kayardı), çizim yapıldıktan sonraki karede denetlenir.
function diziyiGoster(from, to) {
  grafik.timeScale().setVisibleLogicalRange({ from: dizidenMantiksal(from), to: dizidenMantiksal(to) });
  pencereDurumu.bekleyen = true;
  requestAnimationFrame(() => { pencereDurumu.bekleyen = false; pencereyiDenetle(); });
}
// Dizi indeksi (kesirli olabilir) → grafikteki x (piksel), ve tersi.
const diziX = (j) => grafik.timeScale().logicalToCoordinate(dizidenMantiksal(j));
function xtenDizi(x) {
  const l = grafik.timeScale().coordinateToLogical(x);
  return l == null ? null : mantiksaldanDiziye(l);
}

// Penceredeki mumları grafiğe (yeniden) verir.
function goster() {
  const dilim = durum.mumlar.slice(durum.ofset, durum.bitis + 1), r = renkler();
  mumSerisi.setData(dilim.map(mumNoktasi));
  hacimSerisi.setData(dilim.map((m) => hacimNoktasi(m, r)));
}

// ─── Pencere: ne kadar, ne zaman ─────────────────────────────────────────────
// Neden: grafik kütüphanesi bir serinin verisi her değiştiğinde (yeni tek mum dahil) o serinin BÜTÜN
// noktalarını yeniden işler. 15m'de 318 bin mum × 4 seri (mum, hacim, VWAP, RVWAP) replay'de her yeni
// mumu ~230 ms'ye, zaman dilimi geçişini ~1,5 sn'ye çıkarıyordu. Maliyet grafiğe verilen mum sayısıyla
// orantılı olduğundan grafiğe ekranın çevresindeki bir dilim verilir.
//
// Boyut, ekranda görünen mum sayısına (g) göre:
//  - kurulurken ve her genişletmede ekranın iki yanında PAY_HEDEF = max(3000, 3g) mum bırakılır;
//  - bir yanda PAY_ALT = max(500, 1,5g) mumdan az kalınca (ve veri orada bitmiyorsa) o yan genişletilir;
//  - bir yanda PAY_UST = 2 × PAY_HEDEF mumdan çok birikince fazlası atılır (replay'de oynattıkça pencere
//    büyür; atılmazsa her mum yine pahalılaşırdı).
// Varsayılan yakınlıkta (g ≈ 165–225) pencere ~6 bin mum: dört serinin setData'sı ~10 ms, yeni mum
// ~1 ms + çizim. En uzak yakınlıkta (g ≈ 2800) pay g ile büyür; yoksa her birkaç yüz mumluk kaydırmada
// yeniden kurulurdu.
const PAY_ALT = (g) => Math.max(500, 1.5 * g);
const PAY_HEDEF = (g) => Math.max(3000, 3 * g);
const PAY_UST = (g) => 2 * PAY_HEDEF(g);

const pencereDurumu = {
  basili: false,   // grafikte fare/dokunma basılı (kaydırma sürüyor olabilir)
  bekleyen: false, // diziyiGoster'in istediği görünüm henüz uygulanmadı
  kilit: 0,        // seriler güncelleniyor: pencere denetlenmez (bkz. kilitli)
};

// Kütüphane görünür aralık olayını setData'nın İÇİNDE, hemen ateşler. Mumlar yeni pencereye geçmiş ama
// göstergeler henüz eski verideyken grafiğin zaman ekseni ikisinin birleşimidir; o anda okunan görünüm
// yanlıştır. Bu yüzden bir dizi güncelleme sürerken pencere denetlenmez.
function kilitli(f) {
  pencereDurumu.kilit++;
  try { return f(); } finally { pencereDurumu.kilit--; }
}

// Görünmesi istenen [a, b] dizi aralığı için baştan pencere sınırları. Sağ uç açılmış son mumu
// (durum.i) hiçbir zaman geçmez: replay'de gelecek grafiğe hiç verilmez. Görünüm verinin sonuna
// dayansa da pencere en az iki pay boyunda kalır.
function pencereSiniri(a, b) {
  const pay = Math.ceil(PAY_HEDEF(Math.max(1, b - a)));
  const bit = Math.max(0, Math.min(durum.i, Math.ceil(b) + pay));
  const bas = Math.max(0, Math.min(Math.floor(a) - pay, bit - 2 * pay));
  return { bas, bit };
}

// Pencereyi [a, b] görünümüne göre baştan kurar ve mumları grafiğe verir. (Göstergeler kendi
// dilimlerini "kurulum" ya da "pencere" olayında verir; görünümü çağıran ayarlar.)
function pencereKur(a, b) {
  const { bas, bit } = pencereSiniri(a, b);
  durum.ofset = bas;
  durum.bitis = bit;
  goster();
}

// Pencereyi yeni sınırlara taşır, görünümü aynı zaman aralığında tutar.
// Sol uç değişince (parça ekleme ya da soldan atma) grafiğin son mumu aynı kalır; kütüphane görünümü
// "son muma uzaklık" olarak tuttuğu için ekran kendiliğinden, kesin olarak yerinde durur (sürükleme
// sürerken de). Sağ uç değişince son mum değişir; o zaman görünüm önceki dizi aralığına geri istenir.
function pencereyiDegistir(bas, bit) {
  if (bas === durum.ofset && bit === durum.bitis) return;
  const once = gorunenDizi(), sagDegisti = bit !== durum.bitis;
  kilitli(() => {
    durum.ofset = bas;
    durum.bitis = bit;
    goster();
    yay("pencere");
    if (sagDegisti && once) diziyiGoster(once.from, once.to);
  });
}

// Her görünüm değişiminde (kaydırma, yakınlaştırma, yeni mum) çağrılır: pencerenin bir yanı kısaldıysa
// genişletir, fazla uzadıysa kırpar. Fare basılıyken yalnızca sol uç değişir: kütüphane sürüklemeyi
// başladığı andaki "son muma uzaklık"tan hesaplıyor; sürükleme sürerken son mum değişirse görünüm o
// kadar mum zıplardı. Sağ uç fare bırakılınca ayarlanır (tek sürükleme en çok bir ekran kaydırır,
// PAY_ALT da en az bir buçuk ekran olduğu için o arada pencerenin sonu görünmez).
function pencereyiDenetle() {
  if (!durum.mumlar || pencereDurumu.kilit || pencereDurumu.bekleyen || durum.bitis < durum.ofset) return;
  const r = gorunenDizi();
  if (!r || !isFinite(r.from) || !isFinite(r.to)) return;
  const g = Math.max(1, r.to - r.from), alt = PAY_ALT(g), ust = PAY_UST(g);
  const solPay = r.from - durum.ofset, sagPay = durum.bitis - r.to;
  const sol = (solPay < alt && durum.ofset > 0) || solPay > ust;
  const sag = !pencereDurumu.basili && ((sagPay < alt && durum.bitis < durum.i) || sagPay > ust);
  if (!sol && !sag) return;
  const yeni = pencereSiniri(r.from, r.to);
  pencereyiDegistir(Math.min(yeni.bas, sag ? yeni.bit : durum.bitis), sag ? yeni.bit : durum.bitis);
}
grafik.timeScale().subscribeVisibleLogicalRangeChange(() => pencereyiDenetle());

// Pencerenin dışına düşebilecek bir yeri göstermek (Git, son muma dönüş, yeni pozisyon kutusu): pencere
// oraya yetmiyorsa önce oraya kurulur. (diziyiGoster'e doğrudan pencerenin dışı verilmez: kütüphane hiç mum
// görünmeyecek kadar kaydırmaya izin vermez, isteği kırpar ve görünüm eski pencerenin kenarında kalırdı.)
function gorunumuKur(a, b) {
  const alt = PAY_ALT(Math.max(1, b - a));
  const yetiyor = (a - durum.ofset >= alt || durum.ofset === 0) && (durum.bitis - b >= alt || durum.bitis === durum.i);
  kilitli(() => {
    if (!yetiyor) {
      pencereKur(a, b);
      yay("pencere");
    }
    diziyiGoster(a, b);
  });
}

const pencereBirak = () => {
  if (!pencereDurumu.basili) return;
  pencereDurumu.basili = false;
  // Kütüphanenin kendi bırakma işlemi (sürüklemenin bitişi) önce çalışsın.
  setTimeout(pencereyiDenetle);
};
$("#grafik").addEventListener("pointerdown", () => { pencereDurumu.basili = true; }, true);
window.addEventListener("pointerup", pencereBirak, true);
window.addEventListener("pointercancel", pencereBirak, true);
window.addEventListener("blur", pencereBirak);

// ─── Veri ────────────────────────────────────────────────────────────────────
// file:// altında fetch() yerel dosyayı okuyamaz; <script> etiketi okuyabilir.
function veriYukle(parite, zd) {
  const anahtar = `${parite}_${zd}`;
  if (window.VERI?.[anahtar]) return Promise.resolve(window.VERI[anahtar]);
  return new Promise((coz, reddet) => {
    const s = document.createElement("script");
    s.src = `veri/${anahtar}.js`;
    s.onload = () => (window.VERI?.[anahtar] ? coz(window.VERI[anahtar]) : reddet(new Error("boş")));
    s.onerror = () => reddet(new Error("yok"));
    document.head.appendChild(s);
  });
}

// Replay saati: açılmış son mumun KAPANIŞ anı. Zaman dilimi değişince yeni dilimde yalnızca
// bu andan önce kapanmış mumlar açılır; yoksa büyük dilimin henüz bitmemiş mumu geleceği sızdırırdı.
const replaySaati = () => durum.mumlar[durum.i][0] + ZD[durum.zd];

// Kapanışı verilen andan önce ya da o anda olan son mumun indeksi (ikili arama).
function saatteKonumla(saat) {
  const m = durum.mumlar, sure = ZD[durum.zd];
  let lo = 0, hi = m.length - 1, sonuc = 0;
  while (lo <= hi) {
    const orta = (lo + hi) >> 1;
    if (m[orta][0] + sure <= saat) { sonuc = orta; lo = orta + 1; } else hi = orta - 1;
  }
  return sonuc;
}

// saat: replay açıkken replay saati (bu andan önce kapanmış mumlar açılır).
// merkez: replay kapalıyken ekranın ortasında durması istenen an (parite/zaman dilimi değişince görünüm kaymasın).
async function yukleVeKonumla(parite, zd, saat, merkez) {
  durdur();
  secimIptal();
  try {
    durum.mumlar = await veriYukle(parite, zd);
  } catch {
    mesajGoster(`Veri dosyası bulunamadı: veri/${parite}_${zd}.js<br>Proje klasöründe <code>python veri_hazirla.py</code> çalıştır.`);
    return;
  }
  mesajGoster("");
  durum.parite = parite;
  durum.zd = zd;
  if (!durum.replay) {
    durum.i = durum.mumlar.length - 1;
    const hedef = merkez != null ? saatteKonumla(merkez) : null;
    const orta = (g) => hedef ?? durum.i - g / 2 + 15;
    // Genişlik iki kez okunur: grafikte henüz hiç mum yokken (sayfanın ilk açılışı) kütüphane görünen
    // aralığı ancak mumlar verildikten sonra söyler; pencere önce yaklaşık genişlikle kurulur.
    kilitli(() => {
      let g = gorunenGenislik();
      pencereKur(orta(g) - g / 2, orta(g) + g / 2);
      g = gorunenGenislik();
      diziyiGoster(orta(g) - g / 2, orta(g) + g / 2);
      tarihSiniri();
      yay("kurulum");
    });
    durumYaz();
    return;
  }
  durum.i = saat != null ? saatteKonumla(saat) : varsayilanBaslangic();
  if (saat != null && durum.i >= durum.mumlar.length - 1) durum.i = durum.mumlar.length - 2; // en az bir mum ilerisi kalsın
  // İstenen an verinin başından önceyse (ör. 15m yalnızca son 4 yılı kapsıyor), ilk muma
  // konsaydı solunda hiç geçmiş olmazdı ve grafik tek mumla boş görünürdü. Bu yüzden
  // verinin başından GECMIS_MUM kadar sonrasına konur.
  const ilkKapanis = durum.mumlar[0][0] + ZD[zd];
  if (saat != null && saat < ilkKapanis) {
    durum.i = Math.min(durum.mumlar.length - 1, GECMIS_MUM);
    bildir(`${parite} ${zd} verisi ${zamanYaz(durum.mumlar[0][0])} tarihinde başlıyor. ` +
      `Replay, öncesinde ${GECMIS_MUM} mum geçmiş olsun diye ${zamanYaz(durum.mumlar[durum.i][0])} tarihine alındı.`, "warning");
  }
  kilitli(() => {
    sagaYasla(true);
    tarihSiniri();
    yay("kurulum");
  });
  durumYaz();
}

// Ekranda görünen mum sayısı; yakınlaştırma düzeyi korunsun diye (ilk açılışta 165).
function gorunenGenislik() {
  const r = gorunenDizi();
  return r && isFinite(r.to - r.from) && r.to - r.from > 10 ? r.to - r.from : 165;
}
// Son açık mum sağda, önünde 15 mumluk boşluk kalacak biçimde görünüm. kur: pencere baştan oraya
// kurulur (genişlik, yukleVeKonumla'daki nedenle, pencere kurulduktan sonra yeniden okunur); kurulmazsa
// pencere oraya yetmiyorsa taşınır (replay'de geriye bakarken pencere son mumdan uzakta olabilir).
function sagaYasla(kur) {
  let g = gorunenGenislik();
  if (!kur) return gorunumuKur(durum.i + 15 - g, durum.i + 15);
  pencereKur(durum.i + 15 - g, durum.i + 15);
  g = gorunenGenislik();
  diziyiGoster(durum.i + 15 - g, durum.i + 15);
}

// İlk açılışta, geçmişi görülebilecek kadar geride bir nokta: verinin ortası.
const varsayilanBaslangic = () => Math.min(durum.mumlar.length - 1, Math.max(300, Math.floor(durum.mumlar.length / 2)));

// ─── Replay'i başlatma ve bitirme ────────────────────────────────────────────
// "Replay"e basınca seçim başlar: fare grafikte gezdikçe o mumun sağı karartılır, tıklanan mum
// replay'in son açık mumu olur. Sürükleyince grafik yine kayar; yalnızca kıpırdamadan tıklama seçer.
const secimDurumu = { l: null, basX: 0, basY: 0 };

function replaySec() {
  if (!durum.mumlar || engelVar()) return;
  durdur();
  aracSec("imlec"); // yarım kalmış çizim aracı, replay başlayınca ilk tıklamayı yutmasın
  durum.secim = true;
  secimDurumu.l = null;
  $("#grafik").style.cursor = "col-resize";
  $("#replay-sec").classList.add("aktif");
  $("#baslangic-sec").classList.add("aktif");
  bildir("Replay'in başlayacağı mumu grafikte tıkla. Vazgeçmek için Esc.", "info");
}

function secimIptal() {
  if (!durum.secim) return;
  durum.secim = false;
  secimDurumu.l = null;
  $("#grafik").style.cursor = "";
  $("#replay-sec").classList.toggle("aktif", durum.replay);
  $("#baslangic-sec").classList.remove("aktif");
  secimKatmani.guncelle();
}

function replayBaslat(l) {
  const son = durum.mumlar.length - 1;
  // En az birkaç mum geçmiş (göstergeler için) ve en az bir mum gelecek (ilerlemek için) kalmalı.
  const i = Math.max(Math.min(20, son), Math.min(son - 1, Math.round(l)));
  secimIptal();
  durum.replay = true;
  durum.i = i;
  oturumSifirla(); // yeni başlangıç = yeni oturum
  kilitli(() => {
    sagaYasla(true);
    tarihSiniri();
    yay("kurulum");
  });
  durumYaz();
}

function replayBitir() {
  if (engelVar()) return;
  durdur();
  oturumSifirla();
  const saat = durum.mumlar[durum.i][0];
  durum.replay = false;
  yukleVeKonumla(durum.parite, durum.zd, null, saat);
}

// ─── Oturum özeti ────────────────────────────────────────────────────────────
// Replay oturumu: Replay'e basıp başlangıç mumu seçildiği andan Bitir'e ya da yeni bir başlangıca kadar
// (zaman dilimi ya da sayfa yenilemek oturumu bitirmez). Bu oturumda kapanan işlemlerin sayısı, kazanma
// oranı (net R > 0) ve toplam net R yüzen replay çubuğunda sürekli görünür. Net R ortak.js'teki hesapla()
// ile, maliyet düşülmüş (defterdeki sayının aynısı). Açık işlemin anlık R'si katılmaz: henüz sonuç değil.
// Kapanan işlemin hesaba giren alanları burada ayrıca saklanır; defterden sonradan silinen bir işlem
// oturumun gerçekte ne olduğunu değiştirmesin. Sayfa yenilenince kaybolmasın diye, replay konumu gibi,
// tarayıcı deposunda durur.
const OTURUM_ANAHTARI = "backtest-replay-oturum";
const oturum = (() => {
  try {
    const o = JSON.parse(localStorage.getItem(OTURUM_ANAHTARI));
    if (Array.isArray(o?.islemler)) return o;
  } catch { /* ilk açılış */ }
  return { islemler: [] };
})();
const oturumKaydet = () => { try { localStorage.setItem(OTURUM_ANAHTARI, JSON.stringify(oturum)); } catch { /* önemsiz */ } };

function oturumSifirla() {
  oturum.islemler = [];
  oturumKaydet();
  oturumYaz();
}

// pozisyon.js, işlem kapanıp deftere yazılınca çağırır (islem: deftere yazılan kayıt).
function oturumaEkle(islem) {
  const { id, yon, giris, stop, hedef, cikis } = islem;
  oturum.islemler.push({ id, yon, giris, stop, hedef, cikis });
  oturumKaydet();
  oturumYaz();
}

function oturumOzeti() {
  const netler = oturum.islemler.map((i) => hesapla(i).net);
  const kazanan = netler.filter((r) => r > 0).length;
  return { sayi: netler.length, oran: netler.length ? kazanan / netler.length : null, net: netler.reduce((a, r) => a + r, 0) };
}

// Yalnızca oturum değişince (sıfırlama, kapanan işlem) çağrılır, her mumda değil.
function oturumYaz() {
  const o = oturumOzeti(), el = (ad) => document.querySelector(`[data-oturum="${ad}"]`);
  metinYaz(el("sayi"), `${o.sayi} işlem`);
  metinYaz(el("oran"), fmtYuzde(o.oran));
  metinYaz(el("net"), o.sayi ? fmtR(o.net) : "—");
  const r = o.sayi ? renk(o.net) : "";
  for (const s of ["text-success", "text-error"]) el("net").classList.toggle(s, s === r);
}

// Seçim sırasında çizim araçları devre dışı (cizim.js durum.secim'e bakar); bu dinleyiciler yakalama
// evresinde çalışır, grafiğin kendi kaydırması ise bozulmaz.
$("#grafik").addEventListener("pointermove", (e) => {
  if (!durum.secim) return;
  const r = $("#grafik").getBoundingClientRect();
  const j = xtenDizi(e.clientX - r.left);
  secimDurumu.l = j == null ? null : Math.max(0, Math.min(durum.i, Math.round(j))); // dizi indeksi
  secimKatmani.guncelle();
}, true);
$("#grafik").addEventListener("pointerdown", (e) => {
  if (durum.secim) { secimDurumu.basX = e.clientX; secimDurumu.basY = e.clientY; }
}, true);
$("#grafik").addEventListener("pointerup", (e) => {
  if (!durum.secim || e.button !== 0 || secimDurumu.l == null) return;
  if (Math.hypot(e.clientX - secimDurumu.basX, e.clientY - secimDurumu.basY) > 5) return; // sürükleme
  replayBaslat(secimDurumu.l);
}, true);
$("#grafik").addEventListener("pointerleave", () => {
  if (durum.secim) { secimDurumu.l = null; secimKatmani.guncelle(); }
});

// Seçim görseli: seçilecek mumda dikey çizgi, sağındaki her şey karartılmış.
const secimKatmani = {
  guncelle: () => {},
  attached({ requestUpdate }) { this.guncelle = requestUpdate; },
  detached() {},
  updateAllViews() {},
  paneViews() {
    return [{
      zOrder: () => "top",
      renderer: () => ({
        draw: (hedef) => hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
          if (!durum.secim || secimDurumu.l == null) return;
          const x = diziX(secimDurumu.l);
          if (x == null) return;
          const yarim = (diziX(secimDurumu.l + 1) - x) / 2 || 0;
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = renkler().zemin;
          ctx.fillRect(x + yarim, 0, mediaSize.width - x - yarim, mediaSize.height);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "#2962ff"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x + yarim, 0); ctx.lineTo(x + yarim, mediaSize.height); ctx.stroke();
        }),
      }),
    }];
  },
};
mumSerisi.attachPrimitive(secimKatmani);

// ─── Oynatma ─────────────────────────────────────────────────────────────────
function ilerle() {
  if (!durum.replay) return bildir("Önce Replay'e bas ve başlangıç mumunu seç.", "info");
  if (durum.i >= durum.mumlar.length - 1) {
    durdur();
    bildir("Verinin sonuna gelindi.", "info");
    return;
  }
  durum.i++;
  kilitli(() => {
    if (durum.bitis === durum.i - 1) {
      // Pencere son açık mumda bitiyor: yeni mum grafiğe eklenir. (Kullanıcı çok geriye kaydırıp pencere
      // oradayken mum grafiğe verilmez; sağa dönünce pencere kendiliğinden buraya uzar.)
      const m = durum.mumlar[durum.i];
      durum.bitis = durum.i;
      mumSerisi.update(mumNoktasi(m));
      hacimSerisi.update(hacimNoktasi(m));
    }
    yay("mum");
  });
  pencereyiDenetle(); // oynattıkça solda biriken fazlalık atılır
  durumYaz();
}

// Oynat düğmesi oynatma sürerken durdur simgesini gösterir: CSS data-oynuyor'a bakar. Öznitelik yalnızca
// değişince yazılır (durdur her → basışında da çağrılıyor).
function oynatmaSimgesi(oynuyor) {
  const b = $("#oynat"), d = oynuyor ? "1" : "0";
  if (b.dataset.oynuyor !== d) b.dataset.oynuyor = d;
}

function oynat() {
  if (!durum.replay) return bildir("Önce Replay'e bas ve başlangıç mumunu seç.", "info");
  durdur();
  durum.zamanlayici = setInterval(ilerle, Number($("#hiz").value));
  oynatmaSimgesi(true);
}

function durdur() {
  clearInterval(durum.zamanlayici);
  durum.zamanlayici = null;
  oynatmaSimgesi(false);
}

const oynatDurdur = () => (durum.zamanlayici ? durdur() : oynat());

// ─── Üst çubuk ───────────────────────────────────────────────────────────────
function zamanYaz(sn) {
  const g = new Date(sn * 1000).toISOString();
  const tarih = `${g.slice(8, 10)}.${g.slice(5, 7)}.${g.slice(0, 4)}`;
  return durum.zd === "1D" ? tarih : `${tarih} ${g.slice(11, 16)}`;
}

// Metni yalnızca değişince yazar. durumYaz her mumda çağrılır; aynı metni yeniden yazmak da DOM'u
// değiştirir (Tailwind'in tarayıcı derleyicisi DOM değişimlerini izliyor, bkz. pozisyon.js islemKarti).
function metinYaz(el, metin) {
  if (el.textContent !== metin) el.textContent = metin;
}

// Her mumda çağrılır. classList.toggle(ad, zorla) sınıf zaten istenen hâldeyse özniteliğe hiç yazmaz.
function durumYaz() {
  if (!durum.mumlar) return;
  metinYaz($("#anlik-zaman"), durum.replay ? zamanYaz(durum.mumlar[durum.i][0]) : "");
  // Replay düğmesi replay açıkken (ve başlangıç seçilirken) mavi durur: TradingView'deki gibi etkin kip.
  $("#replay-sec").classList.toggle("aktif", durum.replay || durum.secim);
  $("#replay-kontrol").classList.toggle("hidden", !durum.replay);
  $("#replay-kontrol").classList.toggle("flex", durum.replay);
  document.querySelectorAll("#zd-secici input").forEach((el) => (el.checked = el.value === durum.zd));
  $("#parite").value = durum.parite;
  try {
    localStorage.setItem(KONUM_ANAHTARI, JSON.stringify({ parite: durum.parite, zd: durum.zd, replay: durum.replay, saat: replaySaati() }));
  } catch { /* konum hatırlanamazsa sorun değil */ }
}

function tarihSiniri() {
  const m = durum.mumlar;
  const g = (sn) => new Date(sn * 1000).toISOString().slice(0, 10);
  $("#baslangic").min = g(m[0][0]);
  $("#baslangic").max = g(m[m.length - 1][0]);
  $("#baslangic").value = g(m[durum.i][0]);
}

function mesajGoster(html) {
  const k = $("#grafik-mesaj");
  k.innerHTML = html;
  k.classList.toggle("hidden", !html);
  k.classList.toggle("grid", !!html);
}

$("#parite").innerHTML = VARSAYILAN_PARITELER.map((p) => `<option value="${p}">${p}</option>`).join("");
$("#zd-secici").innerHTML = Object.keys(ZD).map((z) =>
  `<input class="zd" type="radio" name="zd" value="${z}" aria-label="${z}">`).join("");

// Ekranın ortasındaki an: replay kapalıyken parite/zaman dilimi değişince görünüm buraya döner.
function ekranOrtasi() {
  const r = gorunenDizi();
  if (!r) return null;
  const l = Math.max(0, Math.min(durum.i, Math.round((r.from + r.to) / 2)));
  return durum.mumlar[l][0];
}

// Parite ya da zaman dilimi değişince replay'de replay saati, değilse ekranın ortası korunur.
function degistir(parite, zd) {
  if (engelVar()) return durumYaz();
  yukleVeKonumla(parite, zd, durum.replay ? replaySaati() : null, durum.replay ? null : ekranOrtasi());
}
$("#parite").addEventListener("change", (e) => degistir(e.target.value, durum.zd));
$("#zd-secici").addEventListener("change", (e) => degistir(durum.parite, e.target.value));

// Tarihe git: grafiği o güne kaydırır (pencere oraya yetmiyorsa oraya taşınır). Replay açıkken
// yalnızca geriye; ileri gizli. Tarih kutusu üst çubuktaki takvim düğmesinin açılır kutusunda; gidince kapanır.
$("#git").addEventListener("click", () => {
  const v = $("#baslangic").value;
  if (!v) return bildir("Bir tarih seç.", "warning");
  const saat = Date.parse(v + "T00:00:00Z") / 1000;
  if (durum.replay && saat > durum.mumlar[durum.i][0]) return bildir("Replay'de ileriye gidilemez; o kısım henüz açılmadı.", "warning");
  const hedef = saat < durum.mumlar[0][0] + ZD[durum.zd] ? 0 : saatteKonumla(saat);
  const g = gorunenGenislik();
  gorunumuKur(hedef - g / 2, hedef + g / 2);
  if ($("#tarih-menu").matches(":popover-open")) $("#tarih-menu").hidePopover();
});
$("#baslangic").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#git").click(); });

// Üst çubuktaki Replay ve yüzen çubuktaki "Başlangıç seç" aynı işi yapar: seçimi başlatır ya da (seçim
// sürüyorsa) iptal eder. Replay kapalıyken yüzen çubuk görünmez, yalnızca üstteki düğme vardır.
const replayDugmesi = () => (durum.secim ? secimIptal() : replaySec());
$("#replay-sec").addEventListener("click", replayDugmesi);
$("#baslangic-sec").addEventListener("click", replayDugmesi);
$("#replay-bitir").addEventListener("click", replayBitir);
$("#oynat").addEventListener("click", oynatDurdur);
$("#sonraki").addEventListener("click", () => { durdur(); ilerle(); });
$("#hiz").addEventListener("change", () => { if (durum.zamanlayici) oynat(); });

// Tek harfli kısayollar (R burada, araç harfleri cizim.js'te) şu durumlarda çalışmaz: yazı kutusuna ya da açılır
// listeye yazılırken (harf oraya aittir), Fib ayar penceresi açıkken, ve Ctrl/Alt/Cmd ile basılınca (Ctrl+R sayfayı
// yenilesin, Ctrl+F arasın: tarayıcının kendi kısayolları bozulmasın).
function kisayolaKapali(e) {
  return e.ctrlKey || e.metaKey || e.altKey || !!e.target.closest?.("input, select, textarea, [contenteditable]") ||
    !!document.querySelector("dialog[open]");
}

document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, select, textarea")) return;
  if (e.key === "Escape" && durum.secim) secimIptal();
  else if (e.key === "ArrowRight") { e.preventDefault(); durdur(); ilerle(); }
  else if (e.key === " ") { e.preventDefault(); oynatDurdur(); }
  // R: Replay düğmesiyle aynı: kapalıyken başlangıç seçimini başlatır, açıkken geriye yeni başlangıç seçtirir,
  // seçim sürüyorsa bırakır.
  else if (e.key?.toLowerCase() === "r" && !kisayolaKapali(e)) { e.preventDefault(); replayDugmesi(); }
});

// Açık bir açılır menü (Göstergeler, ?) varken Esc yalnızca onu kapatır: aynı tuş seçili çizimi
// bırakmasın, yarım çizimi ya da replay başlangıç seçimini bozmasın. Pencerede yakalama evresinde
// dinlenir, yani sayfadaki bütün öbür klavye dinleyicilerinden önce çalışır.
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const acik = document.querySelector("[popover]:popover-open");
  if (!acik) return;
  acik.hidePopover();
  e.preventDefault();
  e.stopImmediatePropagation();
}, true);

// ─── İpucu ───────────────────────────────────────────────────────────────────
// data-ipucu taşıyan düğmenin üstüne gelince adı, kısayol tuşu (data-tus) ve kısa açıklaması (data-ek) küçük koyu bir kutuda
// hemen görünür; tarayıcının geç açılan, sade "title" kutusu yerine (TradingView'deki gibi). Tek bir öğe
// kullanılır. Sol araç çubuğunda düğmenin sağına, başka yerde altına konur; ekranın kenarından taşmaz.
const ipucu = { el: $("#ipucu"), hedef: null };
function ipucuGoster(hedef) {
  ipucu.hedef = hedef;
  const el = ipucu.el, d = hedef.dataset;
  // Adın sağında kısayol tuşu (data-tus), altında kısa açıklama (data-ek)
  el.innerHTML = `<div class="flex items-center justify-between gap-3"><span>${kacis(d.ipucu)}</span>` +
    (d.tus ? `<kbd>${kacis(d.tus)}</kbd>` : "") + `</div>` + (d.ek ? `<div class="ek">${kacis(d.ek)}</div>` : "");
  el.classList.remove("hidden");
  const r = hedef.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  const yanda = !!hedef.closest("#araclar");
  const x = yanda ? r.right + 8 : r.left + r.width / 2 - w / 2;
  const y = yanda ? r.top + r.height / 2 - h / 2 : r.bottom + 6;
  el.style.left = Math.max(4, Math.min(innerWidth - w - 4, x)) + "px";
  el.style.top = Math.max(4, Math.min(innerHeight - h - 4, y)) + "px";
}
function ipucuGizle() {
  if (!ipucu.hedef) return;
  ipucu.hedef = null;
  ipucu.el.classList.add("hidden");
}
document.addEventListener("pointerover", (e) => {
  const h = e.target.closest?.("[data-ipucu]");
  if (h === ipucu.hedef) return;
  if (h) ipucuGoster(h); else ipucuGizle();
});
// Basınca, tuşa basınca ya da pencereden çıkınca kalkar (açılan menünün üstünde kalmasın).
document.addEventListener("pointerdown", ipucuGizle, true);
document.addEventListener("keydown", ipucuGizle, true);
window.addEventListener("blur", ipucuGizle);

// ─── Ayarlar ─────────────────────────────────────────────────────────────────
// Göstergeler (gosterge.js), Fibonacci (cizim.js), seçili strateji ve işlem kartı (pozisyon.js)
// ayarlarını bu tek depoda tutar. İlk açılışta iki gösterge de açık gelir.
const AYAR_ANAHTARI = "backtest-replay-ayar";
const ayar = (() => {
  const varsayilan = { vwap: true, rvwap: true };
  try { return { ...varsayilan, ...JSON.parse(localStorage.getItem(AYAR_ANAHTARI)) }; }
  catch { return varsayilan; }
})();
const ayarKaydet = () => { try { localStorage.setItem(AYAR_ANAHTARI, JSON.stringify(ayar)); } catch { /* önemsiz */ } };

// ─── Başlat ──────────────────────────────────────────────────────────────────
temaUygula();
oturumYaz();
// Kaldığı yerden: replay açıksa aynı replay saatine döner. Eski sürümün kaydında "replay" alanı
// yok; o sürüm hep replay'deydi, o yüzden yoksa açık sayılır (yarım kalmış bir işlem kaybolmasın).
(function () {
  let k = null;
  try { k = JSON.parse(localStorage.getItem(KONUM_ANAHTARI)); } catch { /* ilk açılış */ }
  if (k && ZD[k.zd] && VARSAYILAN_PARITELER.includes(k.parite)) {
    durum.replay = k.replay !== false;
    yukleVeKonumla(k.parite, k.zd, durum.replay ? k.saat : null);
  } else yukleVeKonumla(durum.parite, durum.zd, null);
})();
