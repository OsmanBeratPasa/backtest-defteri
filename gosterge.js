"use strict";

// Göstergeler: oturum VWAP'ı, Rolling VWAP (RVWAP) ve üst çubuktaki Göstergeler menüsü.
// replay.js'ten hemen sonra yüklenir: grafik, durum, ZD, dinleyiciler, ayar ve ayarKaydet oradan gelir.
//
// İkisi de hacim ağırlıklı ortalama fiyattır: her mumun tipik fiyatı (y + d + k) / 3 hacmiyle
// ağırlıklandırılır, VWAP = Σ(tipik × hacim) / Σ hacim. Farkları hangi mumların toplandığı: oturum
// VWAP'ı dönem başından (gün/hafta/ay) bu yana, Rolling VWAP geriye doğru sabit bir zaman penceresi.
// İkisi de yalnızca açılmış mumlardan (0..durum.i) hesaplanır, geleceğe bakmaz; yeni mumda baştan
// değil, bir adım ilerletilerek güncellenir.
//
// Grafiğe bütün seri değil, yalnızca pencerenin dilimi (durum.ofset..durum.bitis, replay.js) verilir;
// değerler ise hep bütün diziden gelen tam hesapla birebir aynıdır (dilimden önceki mumlar da hesaba
// girer). Gizli bir gösterge hiç hesaplanmaz ve grafiğe verilmez; açılınca hesaplanır.

// İlk açılışta iki gösterge de açık gelir.
ayar.vwap ??= true;
ayar.rvwap ??= true;

const tipik = (m) => (m[2] + m[3] + m[4]) / 3;

// ─── Oturum VWAP'ı ───────────────────────────────────────────────────────────
// Dönem anahtarı: aynı anahtarı taşıyan mumlar aynı VWAP döneminde. Hepsi UTC.
// Hafta: 1 Ocak 1970 perşembeydi; gün sayısına 3 eklenince haftalar pazartesi başlar.
const DONEM = {
  gun: (t) => Math.floor(t / 86400),
  hafta: (t) => Math.floor((Math.floor(t / 86400) + 3) / 7),
  ay: (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); },
};
// Günlük grafikte "gün" VWAP'ı her mumda sıfırlanır ve mumun kendisine eşit olur; bir şey
// söylemez. Bu yüzden 1D'de varsayılan ay.
const varsayilanCapa = (zd) => (zd === "1D" ? "ay" : "gun");
// Seçilen dönem zaman dilimi başına saklanır (ayar.capa); yoksa varsayılan.
const vwapCapa = () => (DONEM[ayar.capa?.[durum.zd]] ? ayar.capa[durum.zd] : varsayilanCapa(durum.zd));

// Saf hesap: [baslangic, bitis] aralığındaki her mum için VWAP değeri ve dönemin ilk mumu mu bilgisi.
// baslangic bir dönemin ilk mumu (ya da 0) olmalı; o zaman sonuç 0'dan yapılan hesapla bit bit aynıdır,
// çünkü birikim her dönem başında sıfırlanır ve bir mumun değeri yalnızca kendi dönemindeki mumlara bağlıdır.
function vwapHesapla(mumlar, bitis, capa, baslangic = 0) {
  const anahtar = DONEM[capa];
  const sonuc = [];
  let pv = 0, v = 0, onceki = null;
  for (let j = baslangic; j <= bitis; j++) {
    const m = mumlar[j];
    const k = anahtar(m[0]);
    const yeniDonem = k !== onceki;
    if (yeniDonem) { pv = 0; v = 0; onceki = k; }
    pv += tipik(m) * m[5];
    v += m[5];
    sonuc.push({ deger: v > 0 ? pv / v : tipik(m), yeniDonem, pv, v });
  }
  return sonuc;
}

// j. mumun dönemindeki ilk mumun indeksi. Dönem anahtarı zamanla hiç azalmadığı için aynı dönemin
// mumları ardışıktır; ikili aramayla bulunur (ay VWAP'ında 15m'de geriye ~3000 mum yürümek yerine ~19 adım).
function donemBasi(mumlar, j, capa) {
  const anahtar = DONEM[capa], k = anahtar(mumlar[j][0]);
  let lo = 0, hi = j;
  while (lo < hi) { const o = (lo + hi) >> 1; if (anahtar(mumlar[o][0]) < k) lo = o + 1; else hi = o; }
  return lo;
}

const vwapSerisi = grafik.addSeries(LWC.LineSeries, {
  color: "#2962ff", lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
  crosshairMarkerVisible: false, title: "VWAP",
});
let vwapSon = null; // son açılmış mumdaki (durum.i) birikim, yeni mumda baştan hesaplamamak için

// Dönem değişen mumda çizgiye boşluk bırakmak için o noktanın rengi saydam: böylece önceki
// dönemden yenisine dikey bir sıçrama çizilmez (TradingView'de de dönemler arası çizgi kopuktur).
const vwapNoktasi = (m, s) => ({ time: m[0], value: s.deger, ...(s.yeniDonem ? { color: "transparent" } : {}) });

function vwapKur() {
  vwapSerisi.applyOptions({ visible: ayar.vwap });
  vwapSon = null;
  if (!ayar.vwap) return vwapSerisi.setData([]);
  const liste = vwapDilimi();
  const m = durum.mumlar, capa = vwapCapa();
  // Pencere son açık mumda bitiyorsa birikim oradan; bitmiyorsa (geriye kaydırılmış replay) ayrıca.
  vwapSon = durum.bitis === durum.i ? liste[liste.length - 1] : vwapHesapla(m, durum.i, capa, donemBasi(m, durum.i, capa)).at(-1);
}

// Pencerenin dilimini grafiğe verir: hesap dilimin ilk mumunun dönem başından başlar.
function vwapDilimi() {
  if (!ayar.vwap) return null;
  const m = durum.mumlar, capa = vwapCapa(), bas = durum.ofset;
  const s = donemBasi(m, bas, capa);
  const liste = vwapHesapla(m, durum.bitis, capa, s);
  const nokta = new Array(durum.bitis - bas + 1);
  for (let k = 0; k < nokta.length; k++) nokta[k] = vwapNoktasi(m[bas + k], liste[bas - s + k]);
  vwapSerisi.setData(nokta);
  return liste;
}

function vwapIlerle() {
  if (!ayar.vwap || !vwapSon) return;
  const m = durum.mumlar[durum.i];
  const anahtar = DONEM[vwapCapa()];
  const yeniDonem = anahtar(m[0]) !== anahtar(durum.mumlar[durum.i - 1][0]);
  const pv = (yeniDonem ? 0 : vwapSon.pv) + tipik(m) * m[5];
  const v = (yeniDonem ? 0 : vwapSon.v) + m[5];
  vwapSon = { deger: v > 0 ? pv / v : tipik(m), yeniDonem, pv, v };
  if (durum.bitis === durum.i) vwapSerisi.update(vwapNoktasi(m, vwapSon)); // yeni mum grafikteyse
}

// ─── Rolling VWAP ────────────────────────────────────────────────────────────
// TradingView'in yerleşik "Rolling VWAP" göstergesinin kuralı. Dönem başında sıfırlanmaz; her mum
// için geriye doğru bir ZAMAN penceresindeki mumların VWAP'ıdır. Yeni mum pencereye girer; sonra en
// eski mum, pencerede RVWAP_MIN_MUM'dan fazla mum olduğu ve (şimdiki mumun açılışı − en eski mumun
// açılışı) ≥ pencere olduğu sürece düşürülür. Pencere mum sayısıyla değil zamanla ölçüldüğü için
// verideki boşluklar (ör. 24.03.2023'teki borsa durması) kendiliğinden doğru ele alınır: boşluktaki
// süre için mum yoktur ama pencere yine "son N gün"dür. En az 10 mum kuralı, pencerede çok az mum
// kaldığında (ör. uzun bir boşluktan sonra) değerin bir iki muma yapışmasını önler.
const RVWAP_MIN_MUM = 10;
const GUN = 86400;
const RVWAP_SECENEKLER = ["oto", "1", "3", "7", "30"]; // "oto" ya da gün sayısı
const rvwapSecim = () => (RVWAP_SECENEKLER.includes(ayar.rvwapPencere) ? ayar.rvwapPencere : "oto");

// Pencere, saniye. Otomatik: TradingView'in mum süresine göre seçtiği süre; 15m ve 1h'de 1 gün,
// 4h'de 3 gün, 1D'de 30,4375 gün (bir yılın ortalama ayı).
function rvwapPencere() {
  const secim = rvwapSecim();
  if (secim !== "oto") return Number(secim) * GUN;
  const s = ZD[durum.zd];
  return s <= 3600 ? GUN : s <= 4 * 3600 ? 3 * GUN : s <= 12 * 3600 ? 7 * GUN : 30.4375 * GUN;
}

// Kayan toplam. Akla ilk gelen yol, pencereye gireni toplama ekleyip düşeni çıkarmak; ama yüz binlerce
// ekle-çıkar sonunda kayan nokta hatası birikir (büyük bir toplamdan sayı çıkarınca son basamaklar
// yuvarlanır ve o yuvarlama toplamda kalır). Burada hiç çıkarma yok; pencere iki parçada tutulur:
//  - arka parça: son "çevirme"den bu yana gelen mumlar, toplamları düz biriktirilir;
//  - ön parça: daha eski mumlar; her biri için "bu mumdan ön parçanın sonuna kadar" toplam (sonek
//    toplamı) çevirme anında bir kez, sağdan sola hesaplanır.
// Pencerenin toplamı = ön[bas] + arka. Eski mum düşünce yalnızca bas bir ilerler. Ön parça boşken bir
// mum daha düşmesi gerekirse arka parça öne çevrilir. Her mum bir kez eklenir ve en fazla bir kez
// çevrilir: bütün seri O(n), yeni mum başına ortalama O(1). Toplanan her sayı pozitif olduğu için
// hata, pencerenin kendi toplamına göre küçük kalır; geçmişten taşınıp birikmez.
function rvwapBirikim(mumlar, pencere) {
  const onPV = new Float64Array(mumlar.length), onV = new Float64Array(mumlar.length);
  let bas = 0, ayrim = 0, arkaPV = 0, arkaV = 0; // pencere = [bas, son]; ön parça = [bas, ayrim)

  function cevir(i) {
    let pv = 0, v = 0;
    for (let j = i; j >= ayrim; j--) {
      pv += tipik(mumlar[j]) * mumlar[j][5];
      v += mumlar[j][5];
      onPV[j] = pv;
      onV[j] = v;
    }
    ayrim = i + 1;
    arkaPV = arkaV = 0;
  }

  const b = {
    son: -1, // en son eklenen mumun indeksi
    // i. mumu (i = son + 1) pencereye alır, o mumdaki RVWAP değerini döndürür.
    ekle(i) {
      const m = mumlar[i];
      arkaPV += tipik(m) * m[5];
      arkaV += m[5];
      while (i - bas + 1 > RVWAP_MIN_MUM && m[0] - mumlar[bas][0] >= pencere) {
        if (bas === ayrim) cevir(i);
        bas++;
      }
      b.son = i;
      const on = bas < ayrim;
      const pv = (on ? onPV[bas] : 0) + arkaPV, v = (on ? onV[bas] : 0) + arkaV;
      return v > 0 ? pv / v : tipik(m); // hacimsiz pencerede oturum VWAP'ı gibi tipik fiyat
    },
  };
  return b;
}

// Saf hesap: [0, bitis] aralığındaki her mumun RVWAP değeri ve oraya kadar ilerlemiş birikim.
function rvwapHesapla(mumlar, bitis, pencere) {
  const birikim = rvwapBirikim(mumlar, pencere);
  const degerler = new Array(bitis + 1);
  for (let j = 0; j <= bitis; j++) degerler[j] = birikim.ekle(j);
  return { degerler, birikim };
}

const rvwapSerisi = grafik.addSeries(LWC.LineSeries, {
  color: "#7e57c2", lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
  crosshairMarkerVisible: false, title: "RVWAP",
});

// Bütün dizinin RVWAP değerleri: hep 0. mumdan, sırayla, yalnızca gerektiği kadar ileri hesaplanır.
// Neden 0'dan: kayan toplamın "çevirme" anları geçmişe bağlı; hesap başka bir mumdan başlasa sonuç son
// basamaklarda farklı olurdu (tam hesapla birebir kalmazdı). 318 bin mumun tamamı ~11 ms sürüyor, yani
// dilimin başından önceki mumları da hesaplamak ucuz. Bir mumun değeri yalnızca o muma kadarki mumlara
// bağlı olduğu için hesaplanan değer saklanır: replay geri alınınca, pencere kayınca ya da aynı zaman
// dilimine dönülünce yeniden hesaplanmaz. Son kullanılan 4 parite|zd|pencere tutulur (15m'de biri ~7,6 MB).
const rvwapBellek = new Map(); // anahtar → { mumlar, birikim, degerler: Float64Array }
function rvwapDegerleri(bitis) {
  const pencere = rvwapPencere(), anahtar = `${durum.parite}|${durum.zd}|${pencere}`;
  let o = rvwapBellek.get(anahtar);
  if (!o || o.mumlar !== durum.mumlar) {
    o = { mumlar: durum.mumlar, birikim: rvwapBirikim(durum.mumlar, pencere), degerler: new Float64Array(durum.mumlar.length) };
  }
  rvwapBellek.delete(anahtar); // en son kullanılan en sona
  rvwapBellek.set(anahtar, o);
  if (rvwapBellek.size > 4) rvwapBellek.delete(rvwapBellek.keys().next().value);
  for (let j = o.birikim.son + 1; j <= bitis; j++) o.degerler[j] = o.birikim.ekle(j);
  return o.degerler;
}

function rvwapKur() {
  rvwapSerisi.applyOptions({ visible: ayar.rvwap });
  if (!ayar.rvwap) return rvwapSerisi.setData([]);
  rvwapDilimi();
}

// Pencerenin dilimini grafiğe verir (değerler açılmış son muma kadar hesaplanır).
function rvwapDilimi() {
  if (!ayar.rvwap) return;
  const d = rvwapDegerleri(durum.i), m = durum.mumlar, bas = durum.ofset;
  const nokta = new Array(durum.bitis - bas + 1);
  for (let k = 0; k < nokta.length; k++) nokta[k] = { time: m[bas + k][0], value: d[bas + k] };
  rvwapSerisi.setData(nokta);
}

function rvwapIlerle() {
  if (!ayar.rvwap) return;
  const d = rvwapDegerleri(durum.i);
  if (durum.bitis === durum.i) rvwapSerisi.update({ time: durum.mumlar[durum.i][0], value: d[durum.i] });
}

// ─── Göstergeler menüsü ──────────────────────────────────────────────────────
// Kontroller ayar deposundan doldurulur. Zaman dilimi değişince VWAP dönemi ve otomatik pencere de
// değişebildiği için her kurulumda yeniden yazılır.
function menuYaz() {
  $("#vwap-ac").checked = ayar.vwap;
  $("#rvwap-ac").checked = ayar.rvwap;
  const capa = vwapCapa(), secim = rvwapSecim();
  document.querySelectorAll('[name="vwap-capa"]').forEach((el) => (el.checked = el.value === capa));
  document.querySelectorAll('[name="rvwap-pencere"]').forEach((el) => (el.checked = el.value === secim));
  const gun = (rvwapPencere() / GUN).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
  $("#rvwap-bilgi").textContent = `Son ${gun} gün${secim === "oto" ? ` (${durum.zd} için otomatik)` : ""} · en az ${RVWAP_MIN_MUM} mum`;
}

function gostergeleriKur() {
  vwapKur();
  rvwapKur();
  menuYaz();
}
olay.dinle("kurulum", gostergeleriKur, "gosterge");
olay.dinle("pencere", () => { vwapDilimi(); rvwapDilimi(); }, "gosterge");
olay.dinle("mum", () => { vwapIlerle(); rvwapIlerle(); }, "gosterge");

// Açma/kapama: gizlenen gösterge grafikten boşaltılır, açılan hesaplanıp verilir.
$("#vwap-ac").addEventListener("change", (e) => {
  ayar.vwap = e.target.checked;
  ayarKaydet();
  if (durum.mumlar) vwapKur(); else vwapSerisi.applyOptions({ visible: ayar.vwap });
});
$("#vwap-capa").addEventListener("change", (e) => {
  ayar.capa = { ...ayar.capa, [durum.zd]: e.target.value };
  ayarKaydet();
  if (durum.mumlar) vwapKur();
  menuYaz();
});
$("#rvwap-ac").addEventListener("change", (e) => {
  ayar.rvwap = e.target.checked;
  ayarKaydet();
  if (durum.mumlar) rvwapKur(); else rvwapSerisi.applyOptions({ visible: ayar.rvwap });
});
$("#rvwap-pencere").addEventListener("change", (e) => {
  ayar.rvwapPencere = e.target.value;
  ayarKaydet();
  if (durum.mumlar) rvwapKur();
  menuYaz();
});

menuYaz();
// Veri bu dosya yüklenmeden hazır olduysa ilk kurulum kaçmış olabilir.
if (durum.mumlar) gostergeleriKur();
