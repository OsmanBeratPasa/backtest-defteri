"use strict";

// Hacim profili hesabı (saf). DOM'a, grafiğe, durum'a, ayar'a dokunmaz; yalnızca verilen mum dizileriyle
// çalışır: [zaman_sn, açılış, yüksek, düşük, kapanış, hacim]. Çizen taraf (gösterge, sabit aralık aracı)
// buradaki işlevleri çağırır; hesabın kendisi tarayıcısız sınanır (test/takimlar/hacim-hesap.test.js).
//
// Hacim profili, bir zaman aralığında hacmin hangi FİYATLARDA döndüğünü gösterir: fiyat ekseni eşit
// yükseklikte satırlara bölünür, her satıra o fiyatlarda dönen hacim yazılır.
//   POC (point of control)     hacmi en büyük satır; fiyatı satırın ortası
//   Değer alanı (value area)   POC'un çevresinde, toplam hacmin belli bir oranını (%70) taşıyan satırlar
//   VAH / VAL                  değer alanının üst / alt sınırı
//
// Elimizde işlem bazında veri yok, yalnızca mumlar var: bir mumun hacminin mumun içinde hangi fiyatta
// döndüğünü bilmiyoruz. TradingView'in de yaptığı yaklaşık hesap kullanılır: mumun hacmi düşük–yüksek
// aralığına eşit yayılmış sayılır, her satıra mumun o satırla kesiştiği oranda hacim yazılır (düşük = yüksek
// ise hepsi tek satıra). Bu yüzden ince mumlar (15m) kaba mumlardan (1D) daha doğru sonuç verir;
// hacimKaynakDilimi hangi dilimin mumlarının kullanılacağını söyler. Yükseliş mumunun (kapanış ≥ açılış)
// hacmi "alış", düşüş mumununki "satış" sayılır: grafikteki hacim çubuklarının rengiyle aynı kural.
//
// ─── Arayüz ──────────────────────────────────────────────────────────────────
// hacimProfili(mumlar, bas, bit, { satir = 24, adim, degerAlani = 0.7 })  → profil
//     mumlar bütün dizi; [bas, bit] dahil dizin aralığı (dizinin dışına taşan kısmı kırpılır).
//     satir: fiyat aralığı (en düşük – en yüksek) bu kadar eşit satıra bölünür.
//     adim: verilirse satır yüksekliği bu fiyat adımıdır, sınırlar adımın katlarına oturur, satir yok sayılır.
//     degerAlani: 0–1 arası oran (1 ve üstü: hacmi olan bütün satırlar; 0: yalnızca POC satırı).
// hacimProfiliZaman(mumlar, mumSuresi, t0, t1, secenek)  → profil
//     Açılışı ≥ t0 ve KAPANIŞI ≤ t1 olan mumlar (mumSuresi saniye). Replay'de t1 = replay saati verilir.
// hacimAralik(mumlar, mumSuresi, t0, t1)  → [bas, bit]     aynı kuralın dizin aralığı (boşsa bas > bit)
// hacimKaynakDilimi(grafikZd, aralikSaniye, { sinir = 50000 })  → "15m" | "1h" | "4h" | "1D"
// hacimPocSatiri(toplam)  → satır, hacim yoksa -1
// hacimDegerAlani(toplam, pocSatir, oran)  → { altSatir, ustSatir, hacim }
//
// Profil nesnesi:
//   bas, bit, mumSayisi     hesaba giren dizin aralığı (kırpılmış) ve mum sayısı
//   alt, ust                profilin fiyat aralığı: ilk satırın alt, son satırın üst sınırı. Satır sayısı
//                           kipinde hacmi olan mumların en düşüğü ve en yükseği; adım kipinde adımın katları
//   adim, satirSayisi       satır yüksekliği (fiyat) ve satır sayısı
//   toplam, alis, satis     Float64Array(satirSayisi); satır 0 en alttaki. toplam[i] = alis[i] + satis[i]
//                           i. satır [alt + i·adim, alt + (i+1)·adim) fiyatlarını kapsar (son satır ust'ü de)
//   hacim                   aralıktaki mumların toplam hacmi (= satırların toplamı)
//   pocSatir, poc           en büyük satır ve orta fiyatı; çubukları ölçeklemek için en büyük = toplam[pocSatir]
//   vaAltSatir, vaUstSatir  değer alanının ilk ve son satırı
//   vah, val                değer alanının üst ve alt fiyat sınırı
//   vaHacim                 değer alanındaki satırların toplamı
// Boş profil (çizilecek bir şey yok): satirSayisi 0, diziler boş, hacim 0, alt/ust/poc/vah/val null,
//   pocSatir/vaAltSatir/vaUstSatir -1. İki durumda döner: aralıkta mum yok (bas > bit, boş dizi; bas 0,
//   bit -1, mumSayisi 0) ya da mum var ama hiçbirinin hacmi yok (bas/bit/mumSayisi aralığı söyler).
//   Boş olmayan profilde hacim > 0'dır ve poc/vah/val hep sayıdır.
// Hacimsiz mumlar ne hacme ne fiyat aralığına girer.
// Bütün mumlar tek fiyatta (ve adim verilmemiş): tek satır, adim 0, alt = ust = poc = vah = val = o fiyat.
//
// Bu dosyanın ortak kapsama bıraktığı adlar yukarıdaki altı işlev, hacimIzgara, hacimBosProfil ve HACIM_ ile
// başlayan sabitlerdir.

const HACIM_SATIR = 24;          // varsayılan satır sayısı
const HACIM_DEGER_ALANI = 0.7;   // varsayılan değer alanı oranı
// Satır sayısının üst sınırı. Çok küçük bir adım (BTC'de 0,01 gibi) milyonlarca satır demek olurdu: bellek
// dolar, çizim durur. Sınır aşılırsa adım, istenen adımın tam katına büyütülür.
const HACIM_EN_COK_SATIR = 5000;
// Bir profile girecek en çok mum (hacimKaynakDilimi). 50 bin mum ~2 ms'de hesaplanıyor; kaydırırken her
// karede yeniden hesaplansa bile kare süresinin (16 ms) küçük bir parçası. Bu yüzden artımlı güncelleme
// (replay'de sağa bir mum eklenince baştan hesaplamama) yazılmadı: gerek yok, üstelik sabit satır sayısında
// yeni mum fiyat aralığını genişletince bütün satır sınırları değişir ve yine baştan hesap gerekir.
const HACIM_MUM_SINIRI = 50000;
// Kayan nokta payı: değer alanı hedefinde toplam hacmin, sabit adımda adımın oranı olarak (milyarda bir).
// Bkz. hacimDegerAlani ve hacimIzgara.
const HACIM_PAY = 1e-9;
// Veri dosyası olan zaman dilimleri, inceden kabaya; süre saniye.
const HACIM_DILIMLER = [["15m", 900], ["1h", 3600], ["4h", 14400], ["1D", 86400]];

// Çizilecek bir şey olmayan profil: aralıkta mum yok ya da hiçbirinin hacmi yok.
function hacimBosProfil(bas, bit) {
  return {
    bas, bit, mumSayisi: bit - bas + 1, alt: null, ust: null, adim: 0, satirSayisi: 0,
    toplam: new Float64Array(0), alis: new Float64Array(0), satis: new Float64Array(0), hacim: 0,
    pocSatir: -1, poc: null, vaAltSatir: -1, vaUstSatir: -1, vah: null, val: null, vaHacim: 0,
  };
}

// ─── Satır ızgarası ──────────────────────────────────────────────────────────
// Aralığın en düşük ve en yüksek fiyatından satırların yerini belirler: { alt, ust, adim, satirSayisi }.
// Satır sınırının tek tanımı vardır: i. sınır = alt + i × adim. Dağıtım da çizim de bunu kullanır.
function hacimIzgara(enDusuk, enYuksek, satir, sabitAdim) {
  if (sabitAdim > 0 && Number.isFinite(sabitAdim)) {
    // Sabit adım: sınırlar adımın katları (100, 150, 200 …), satır sayısı aralığa göre çıkar.
    // Pay: tam bir katın üstünde duran fiyat (0,3 ve adım 0,1) bölününce 2,9999… çıkabilir; pay olmasa
    // altta ya da üstte içinde hacim olmayan bir "hayalet satır" açılırdı. Bedeli: alt, en düşük fiyatın
    // en çok adımın milyarda biri kadar üstünde kalabilir (ust için tersi); o kırpıntı uç satıra yazılır.
    let adim = sabitAdim;
    for (;;) {
      const alt = Math.floor(enDusuk / adim + HACIM_PAY) * adim;
      const n = Math.max(1, Math.ceil((enYuksek - alt) / adim - HACIM_PAY));
      if (n <= HACIM_EN_COK_SATIR) return { alt, ust: alt + n * adim, adim, satirSayisi: n };
      adim *= Math.ceil(n / HACIM_EN_COK_SATIR); // tam kat: sınırlar yine istenen adımın katlarında kalır
    }
  }
  // Sabit satır sayısı: aralık eşit bölünür.
  let n = Math.floor(satir);
  if (!(n >= 1)) n = HACIM_SATIR;
  if (n > HACIM_EN_COK_SATIR) n = HACIM_EN_COK_SATIR;
  const adim = (enYuksek - enDusuk) / n;
  // Bütün mumlar aynı fiyattaysa (ya da aralık sayının çözünürlüğünden küçükse) bölünecek bir şey yok:
  // tek satır, yüksekliği aralığın kendisi (aynı fiyatta 0).
  if (!(enDusuk + adim > enDusuk)) return { alt: enDusuk, ust: enYuksek, adim: enYuksek - enDusuk, satirSayisi: 1 };
  return { alt: enDusuk, ust: enYuksek, adim, satirSayisi: n };
}

// ─── POC ─────────────────────────────────────────────────────────────────────
// Hacmi en büyük satır. Eşitlikte aralığın ortasına en yakın olan seçilir (iki uçta eşit iki tepe varsa
// profilin gövdesine yakın olan; mumların sırasına bağlı olmayan bir kural); o da eşitse alttaki.
// Hiç hacim yoksa -1.
function hacimPocSatiri(toplam) {
  const orta = (toplam.length - 1) / 2;
  let satir = -1, en = 0;
  for (let i = 0; i < toplam.length; i++) {
    const v = toplam[i];
    if (v > en || (v === en && satir >= 0 && Math.abs(i - orta) < Math.abs(satir - orta))) { en = v; satir = i; }
  }
  return satir;
}

// ─── Değer alanı ─────────────────────────────────────────────────────────────
// Borsaların (CME) ve TradingView'in kuralı: POC satırından başlanır. Alanın hemen üstündeki iki satırın
// toplamı ile hemen altındaki iki satırın toplamı karşılaştırılır; büyük olan çift alana katılır. Eşitse
// ikisi de katılır; bir tarafta satır kalmadıysa öbür taraftan alınır (tek satır kaldıysa çift o tek satırdır).
// Alanın hacmi toplam hacmin `oran`ına ulaşınca durulur. Çift bütün olarak katıldığı için alan çoğu zaman
// hedefi biraz aşar. Dönen: { altSatir, ustSatir, hacim }; POC yoksa satırlar -1.
//
// Kayan nokta payı: 0,7 × toplam gibi bir çarpım, elle hesapta tam sınırda duran bir alanı (ör. 100'ün 70'i)
// son basamaktaki yuvarlama yüzünden "henüz ulaşmadı" gösterebilir ve alan bir çift satır fazla büyür.
// Hedef, toplamın milyarda biri kadar aşağı çekilir; sonuç başka hiçbir durumda değişmez.
function hacimDegerAlani(toplam, pocSatir, oran = HACIM_DEGER_ALANI) {
  const n = toplam.length;
  if (!(pocSatir >= 0 && pocSatir < n)) return { altSatir: -1, ustSatir: -1, hacim: 0 };
  let butun = 0;
  for (let i = 0; i < n; i++) butun += toplam[i];
  // Oranı kırpmaya gerek yok: 1'den büyük hedefe hiç ulaşılmaz (bütün satırlar), 0 ve altı yalnızca POC satırı.
  const hedef = (Number.isFinite(oran) ? oran : HACIM_DEGER_ALANI) * butun * (1 - HACIM_PAY);

  let a = pocSatir, u = pocSatir, hacim = toplam[pocSatir];
  while (hacim < hedef && (a > 0 || u < n - 1)) {
    const ustVar = u < n - 1, altVar = a > 0;
    const u2 = Math.min(n - 1, u + 2), a2 = Math.max(0, a - 2);
    let ustT = 0, altT = 0;
    for (let i = u + 1; i <= u2; i++) ustT += toplam[i];
    for (let i = a2; i < a; i++) altT += toplam[i];
    // İki karar da alan büyümeden verilir: eşitlikte iki çift birden katılır.
    const ustAl = ustVar && (!altVar || ustT >= altT);
    const altAl = altVar && (!ustVar || altT >= ustT);
    if (ustAl) { hacim += ustT; u = u2; }
    if (altAl) { hacim += altT; a = a2; }
  }
  return { altSatir: a, ustSatir: u, hacim };
}

// ─── Profil ──────────────────────────────────────────────────────────────────
function hacimProfili(mumlar, bas, bit, secenek) {
  const { satir = HACIM_SATIR, adim: sabitAdim = 0, degerAlani = HACIM_DEGER_ALANI } = secenek || {};
  const uzunluk = mumlar ? mumlar.length : 0;
  bas = Math.max(0, Math.ceil(bas));
  bit = Math.min(uzunluk - 1, Math.floor(bit));
  if (!(bas <= bit)) return hacimBosProfil(0, -1);

  // 1. geçiş: fiyat aralığı = hacmi olan mumların en düşüğü – en yükseği. Hacimsiz mum aralığa girmez:
  // o mumda işlem olmamıştır, fiyatı bir önceki kapanışın kopyasıdır ve o sırada işlem gören aralığın
  // dışında kalabilir (BTCUSDT 2017'de var: 15m mumlarının aralığı aynı saatin 1h mumundan taşıyordu).
  let enDusuk = Infinity, enYuksek = -Infinity;
  for (let j = bas; j <= bit; j++) {
    const m = mumlar[j];
    if (!(m[5] > 0) || !(m[2] >= m[3])) continue; // hacimsiz ya da bozuk mum
    if (m[3] < enDusuk) enDusuk = m[3];
    if (m[2] > enYuksek) enYuksek = m[2];
  }
  if (!(Number.isFinite(enDusuk) && Number.isFinite(enYuksek))) return hacimBosProfil(bas, bit);

  const { alt, ust, adim, satirSayisi } = hacimIzgara(enDusuk, enYuksek, satir, sabitAdim);
  const son = satirSayisi - 1;
  const alis = new Float64Array(satirSayisi), satis = new Float64Array(satirSayisi), toplam = new Float64Array(satirSayisi);

  // Fiyatın düştüğü satır. Bölme yalnızca tahmindir: tam sınırdaki bir fiyatta bir satır şaşabilir
  // (0,9 fiyatı, 0,3'ten başlayan 0,2'lik satırlarda 2,9999… çıkar). Sonra sınırın kendisiyle
  // (alt + i × adim) düzeltilir; düzeltilmezse o mumun sınırdaki payı eksi çıkar ve boş bir satıra
  // eksi hacim yazılır. Aralığın en üst fiyatı son satıra aittir.
  // Math.floor yerel ada alınır: tarayıcısız testte (node:vm) ortak kapsamdaki adlara erişim çok yavaş,
  // iç döngüde 50 bin mum 22 ms sürüyordu (şimdi ~2 ms). Tarayıcıda fark etmez.
  const taban = Math.floor;
  const satirBul = (p) => {
    let i = taban((p - alt) / adim);
    if (i < 0) i = 0; else if (i > son) i = son;
    while (i > 0 && p < alt + i * adim) i--;
    while (i < son && p >= alt + (i + 1) * adim) i++;
    return i;
  };

  // 2. geçiş: her mumun hacmi, düşük–yüksek aralığının kestiği satırlara kesişme oranında. Yalnızca toplama
  // var (çıkarma yok): her satırdaki hata o satırın kendi büyüklüğüne göre küçük kalır.
  let hacim = 0;
  for (let j = bas; j <= bit; j++) {
    const m = mumlar[j], h = m[5], d = m[3], y = m[2];
    if (!(h > 0) || !(y >= d)) continue;
    hacim += h;
    const hedef = m[4] >= m[1] ? alis : satis;
    if (son === 0) { hedef[0] += h; continue; }
    const i0 = satirBul(d), i1 = satirBul(y);
    if (i0 === i1) { hedef[i0] += h; continue; } // mum tek satırın içinde (düşük = yüksek de burada)
    const yogunluk = h / (y - d); // birim fiyat başına hacim
    hedef[i0] += yogunluk * (alt + (i0 + 1) * adim - d);
    const dolu = yogunluk * adim;
    for (let i = i0 + 1; i < i1; i++) hedef[i] += dolu;
    hedef[i1] += yogunluk * (y - (alt + i1 * adim)); // yüksek tam sınırdaysa 0: üst satıra hacim sızmaz
  }
  for (let i = 0; i < satirSayisi; i++) toplam[i] = alis[i] + satis[i];

  const pocSatir = hacimPocSatiri(toplam);
  // Aralık hacmi olan mumlardan kurulduğu için burada hep bir POC vardır; yine de sayı olmayan bir sonuç
  // dönmesin diye (ör. satırlara yazılan paylar sıfıra yuvarlandıysa) boş profil.
  if (pocSatir < 0) return hacimBosProfil(bas, bit);
  const va = hacimDegerAlani(toplam, pocSatir, degerAlani);
  return {
    bas, bit, mumSayisi: bit - bas + 1, alt, ust, adim, satirSayisi, toplam, alis, satis, hacim,
    pocSatir, poc: alt + (pocSatir + 0.5) * adim,
    vaAltSatir: va.altSatir, vaUstSatir: va.ustSatir,
    // Son satırın üst sınırı ust'ün kendisi: alt + n × adim son basamakta ust'ten şaşabilir.
    vah: va.ustSatir === son ? ust : alt + (va.ustSatir + 1) * adim,
    val: alt + va.altSatir * adim,
    vaHacim: va.hacim,
  };
}

// ─── Zaman aralığı ───────────────────────────────────────────────────────────
// Açılışı ≥ t0 ve KAPANIŞI (açılış + mumSuresi) ≤ t1 olan mumların dizin aralığı: [bas, bit]; hiç mum
// yoksa bas > bit. İkili arama: mumlar zamana göre sıralı, boşluklar (borsa durması) sorun değil.
//
// Kapanış kuralı replay'de geleceğin sızmamasının dayanağıdır: t1 replay saatiyse (açılmış son mumun
// kapanış anı), kapanışı t1'den sonra olan mum bir kısmı aralığa düşse bile alınmaz. Bir mumun yükseği,
// düşüğü ve hacmi ancak kapanınca bellidir; yarım mumu almak henüz yaşanmamış fiyatı ve hacmi göstermek olurdu.
// Baş taraf da aynı mantıkla: t0'dan önce açılan mum, hacminin ne kadarının t0'dan sonra olduğu
// bilinemediği için alınmaz.
function hacimAralik(mumlar, mumSuresi, t0, t1) {
  const n = mumlar ? mumlar.length : 0;
  let lo = 0, hi = n; // açılışı ≥ t0 olan ilk mum
  while (lo < hi) {
    const o = (lo + hi) >>> 1;
    if (mumlar[o][0] < t0) lo = o + 1; else hi = o;
  }
  const bas = lo;
  lo = 0; hi = n; // kapanışı ≤ t1 olmayan ilk mum; bir öncesi aralığın son mumu
  while (lo < hi) {
    const o = (lo + hi) >>> 1;
    if (mumlar[o][0] + mumSuresi <= t1) lo = o + 1; else hi = o;
  }
  return [bas, lo - 1];
}

function hacimProfiliZaman(mumlar, mumSuresi, t0, t1, secenek) {
  const [bas, bit] = hacimAralik(mumlar, mumSuresi, t0, t1);
  return hacimProfili(mumlar, bas, bit, secenek);
}

// ─── Kaynak zaman dilimi ─────────────────────────────────────────────────────
// Profil hangi zaman diliminin mumlarından hesaplansın? Mum ne kadar inceyse "hacim mumun aralığına eşit
// yayılmış" varsayımı o kadar az şey söyler, sonuç o kadar doğrudur: günlük grafikte bile 15 dakikalık
// mumlar kullanılmak istenir. Ama aralık çok genişse mum sayısı büyür; sınırı (sinir) aşmayan en ince
// dilim seçilir. Grafiğin kendi diliminden kabası hiç seçilmez; hiçbiri sığmıyorsa grafiğin dilimi döner
// (o mumlar zaten bellekte). aralikSaniye: profilin zaman aralığının uzunluğu (t1 − t0).
// Türetilmiş grafik dilimlerinin süresi (Tur 27): onların da daha ince bir dosya dilimi seçilebilsin.
const HACIM_TURETILMIS = { "30m": 1800, "90m": 5400, "2h": 7200, "6h": 21600, "12h": 43200, "1W": 604800 };
function hacimKaynakDilimi(grafikZd, aralikSaniye, { sinir = HACIM_MUM_SINIRI } = {}) {
  const kendi = HACIM_DILIMLER.find(([zd]) => zd === grafikZd) || (HACIM_TURETILMIS[grafikZd] ? [grafikZd, HACIM_TURETILMIS[grafikZd]] : null);
  if (!kendi) return grafikZd; // bilinmeyen dilim: karar verilemez, olduğu gibi
  for (const [zd, sure] of HACIM_DILIMLER) {
    if (sure >= kendi[1]) break;
    if (aralikSaniye / sure <= sinir) return zd;
  }
  return grafikZd;
}

modulHazir("hacim-profili-hesap");
