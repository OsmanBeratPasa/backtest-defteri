"use strict";

// Rolling VWAP (RVWAP) göstergesi. js/gosterge/cekirdek.js'ten sonra yüklenir (gosterge kaydı, tipik).
// Hacim ağırlıklı ortalama fiyatın ne olduğu ve grafiğe nasıl verildiği js/gosterge/vwap.js'in başında.

// ─── Rolling VWAP ────────────────────────────────────────────────────────────
// TradingView'in yerleşik "Rolling VWAP" göstergesinin kuralı. Dönem başında sıfırlanmaz; her mum
// için geriye doğru bir ZAMAN penceresindeki mumların VWAP'ıdır. Yeni mum pencereye girer; sonra en
// eski mum, pencerede RVWAP_MIN_MUM'dan fazla mum olduğu ve (şimdiki mumun açılışı − en eski mumun
// açılışı) ≥ pencere olduğu sürece düşürülür. Pencere mum sayısıyla değil zamanla ölçüldüğü için
// verideki boşluklar (ör. 24.03.2023'teki borsa durması) kendiliğinden doğru ele alınır: boşluktaki
// süre için mum yoktur ama pencere yine "son N gün"dür. En az 10 mum kuralı, pencerede çok az mum
// kaldığında (ör. uzun bir boşluktan sonra) değerin bir iki muma yapışmasını önler.
const RVWAP_MIN_MUM = 10;
const RVWAP_GUN = 86400;
const RVWAP_SECENEKLER = ["oto", "1", "3", "7", "30"]; // "oto" ya da gün sayısı
const rvwapSecim = () => (RVWAP_SECENEKLER.includes(ayar.rvwapPencere) ? ayar.rvwapPencere : "oto");

// Pencere, saniye. Otomatik: TradingView'in mum süresine göre seçtiği süre; 15m ve 1h'de 1 gün,
// 4h'de 3 gün, 1D'de 30,4375 gün (bir yılın ortalama ayı).
function rvwapPencere() {
  const secim = rvwapSecim();
  if (secim !== "oto") return Number(secim) * RVWAP_GUN;
  const s = ZD[durum.zd];
  return s <= 3600 ? RVWAP_GUN : s <= 4 * 3600 ? 3 * RVWAP_GUN : s <= 12 * 3600 ? 7 * RVWAP_GUN : 30.4375 * RVWAP_GUN;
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
    // ekle(i)'nin döndüreceği değer, durumu DEĞİŞTİRMEDEN (i = son + 1). Canlı modda son mum kapanmamış olabilir ve
    // yerinde değişir; birikime katılmaz, her seferinde buradan bakılır. Sonuç ekle(i)'ninkiyle bit bit aynı: pencere
    // ön parçada başlıyorsa aynı toplama, çevirme gerekecek kadar kaydıysa cevir'in aynı sırayla (i'den geriye) toplamı.
    bak(i) {
      const m = mumlar[i];
      const aPV = arkaPV + tipik(m) * m[5], aV = arkaV + m[5];
      let bs = bas;
      while (i - bs + 1 > RVWAP_MIN_MUM && m[0] - mumlar[bs][0] >= pencere) bs++;
      let pv, v;
      if (bs < ayrim) { pv = onPV[bs] + aPV; v = onV[bs] + aV; }
      else if (bs === ayrim) { pv = aPV; v = aV; }
      else {
        pv = 0; v = 0;
        for (let j = i; j >= bs; j--) { pv += tipik(mumlar[j]) * mumlar[j][5]; v += mumlar[j][5]; }
      }
      return v > 0 ? pv / v : tipik(m);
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

// Renk Masa'dan (--m-gosterge-2); tema değişince yeniden verilir (tema()).
const rvwapSerisi = grafik.addSeries(LWC.LineSeries, {
  color: masaRengi("gosterge-2"), lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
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
  // Son mum (bitis) birikime katılmaz, bak()'la bulunur: canlı modda kapanmamış olabilir ve dizi kopyalanmadan yerinde
  // değişir (js/replay.js, kimlik aynı kalır). Bir sonraki mum açılınca kesin değeriyle katılır.
  for (let j = o.birikim.son + 1; j < bitis; j++) o.degerler[j] = o.birikim.ekle(j);
  if (bitis > o.birikim.son) o.degerler[bitis] = o.birikim.bak(bitis);
  return o.degerler;
}

function rvwapKur() {
  rvwapSerisi.applyOptions({ visible: gosterge.acik("rvwap") });
  if (!gosterge.acik("rvwap")) return rvwapSerisi.setData([]);
  rvwapDilimi();
}

// Pencerenin dilimini grafiğe verir (değerler açılmış son muma kadar hesaplanır).
function rvwapDilimi() {
  if (!gosterge.acik("rvwap")) return;
  const d = rvwapDegerleri(durum.i), m = durum.mumlar, bas = durum.ofset;
  const nokta = new Array(durum.bitis - bas + 1);
  for (let k = 0; k < nokta.length; k++) nokta[k] = { time: m[bas + k][0], value: d[bas + k] };
  rvwapSerisi.setData(nokta);
}

function rvwapIlerle() {
  if (!gosterge.acik("rvwap")) return;
  const d = rvwapDegerleri(durum.i);
  if (durum.bitis === durum.i) rvwapSerisi.update({ time: durum.mumlar[durum.i][0], value: d[durum.i] });
}

gosterge.ekle({
  kimlik: "rvwap", ad: "Kayan VWAP (Rolling)", kod: "RVWAP", tur: "hacim", sira: 20, varsayilanAcik: true,
  ozet: () => `${(rvwapPencere() / RVWAP_GUN).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}g`,
  kur: rvwapKur,
  pencere: rvwapDilimi,
  mum: rvwapIlerle,
  sonMum: rvwapIlerle, // aynı zamanlı update son noktayı yerinde günceller; değer bak()'tan, taze
  tema() { rvwapSerisi.applyOptions({ color: masaRengi("gosterge-2") }); },
  // Menü bölümü: açma/kapama anahtarı, pencere seçimi (Otomatik ya da gün sayısı) ve seçimin açıklaması.
  menu(kap) {
    kap.innerHTML = `${gosterge.anahtar("rvwap", "var(--m-gosterge-2)", "Rolling VWAP")}
      <div id="rvwap-pencere" class="secenekler tam" title="Geriye doğru bakılan zaman penceresi">
        <input class="secenek" type="radio" name="rvwap-pencere" value="oto" aria-label="Otomatik">
        <input class="secenek" type="radio" name="rvwap-pencere" value="1" aria-label="1 gün">
        <input class="secenek" type="radio" name="rvwap-pencere" value="3" aria-label="3 gün">
        <input class="secenek" type="radio" name="rvwap-pencere" value="7" aria-label="7 gün">
        <input class="secenek" type="radio" name="rvwap-pencere" value="30" aria-label="30 gün">
      </div>
      <p id="rvwap-bilgi" class="gosterge-not"></p>`;
    dinle(kap.querySelector("#rvwap-pencere"), "change", (e) => {
      ayar.rvwapPencere = e.target.value;
      ayarKaydet();
      if (durum.mumlar) rvwapKur();
      this.menuYaz();
    }, "rvwap");
  },
  menuYaz() {
    const secim = rvwapSecim();
    document.querySelectorAll('[name="rvwap-pencere"]').forEach((el) => (el.checked = el.value === secim));
    const gun = (rvwapPencere() / RVWAP_GUN).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
    $("#rvwap-bilgi").textContent = `Son ${gun} gün${secim === "oto" ? ` (${durum.zd} için otomatik)` : ""} · en az ${RVWAP_MIN_MUM} mum`;
  },
});

modulHazir("rvwap");
