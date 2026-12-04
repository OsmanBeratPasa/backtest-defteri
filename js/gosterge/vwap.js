"use strict";

// Oturum VWAP'ı göstergesi. js/gosterge/cekirdek.js'ten sonra yüklenir (gosterge kaydı, tipik).
//
// İkisi de (oturum VWAP'ı ve Rolling VWAP) hacim ağırlıklı ortalama fiyattır: her mumun tipik fiyatı
// (y + d + k) / 3 hacmiyle ağırlıklandırılır, VWAP = Σ(tipik × hacim) / Σ hacim. Farkları hangi mumların
// toplandığı: oturum VWAP'ı dönem başından (gün/hafta/ay) bu yana, Rolling VWAP geriye doğru sabit bir zaman
// penceresi. İkisi de yalnızca açılmış mumlardan (0..durum.i) hesaplanır, geleceğe bakmaz; yeni mumda baştan
// değil, bir adım ilerletilerek güncellenir.
//
// Grafiğe bütün seri değil, yalnızca pencerenin dilimi (durum.ofset..durum.bitis, js/grafik.js) verilir;
// değerler ise hep bütün diziden gelen tam hesapla birebir aynıdır (dilimden önceki mumlar da hesaba
// girer). Gizli bir gösterge hiç hesaplanmaz ve grafiğe verilmez; açılınca hesaplanır.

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
const varsayilanCapa = (zd) => (ZD[zd] >= 86400 ? "ay" : ZD[zd] >= 21600 ? "hafta" : "gun");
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

// Renk Masa'dan (--m-gosterge-1); tema değişince yeniden verilir (tema()).
const vwapSerisi = grafik.addSeries(LWC.LineSeries, {
  color: masaRengi("gosterge-1"), lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
  crosshairMarkerVisible: false, title: "VWAP",
});
let vwapSon = null; // son açılmış mumdaki (durum.i) birikim, yeni mumda baştan hesaplamamak için

// Dönemler arası çizgi kopuk olmalı (TradingView'de de öyle). Lightweight Charts'ta i → i+1 parçasının rengi
// BAŞLANGIÇ noktasının (i) rengidir: saydamlık önceki dönemin SON noktasına konur, yeni dönemin ilk noktasına değil.
const vwapNoktasi = (m, s, saydam = false) => ({ time: m[0], value: s.deger, ...(saydam ? { color: "transparent" } : {}) });

function vwapKur() {
  vwapSerisi.applyOptions({ visible: gosterge.acik("vwap") });
  vwapSon = null;
  if (!gosterge.acik("vwap")) return vwapSerisi.setData([]);
  const liste = vwapDilimi();
  const m = durum.mumlar, capa = vwapCapa();
  // Pencere son açık mumda bitiyorsa birikim oradan; bitmiyorsa (geriye kaydırılmış replay) ayrıca.
  vwapSon = durum.bitis === durum.i ? liste[liste.length - 1] : vwapHesapla(m, durum.i, capa, donemBasi(m, durum.i, capa)).at(-1);
}

// Pencerenin dilimini grafiğe verir: hesap dilimin ilk mumunun dönem başından başlar.
function vwapDilimi() {
  if (!gosterge.acik("vwap")) return null;
  const m = durum.mumlar, capa = vwapCapa(), bas = durum.ofset;
  const s = donemBasi(m, bas, capa);
  const liste = vwapHesapla(m, durum.bitis, capa, s);
  const nokta = new Array(durum.bitis - bas + 1);
  for (let k = 0; k < nokta.length; k++) {
    const sonraki = liste[bas - s + k + 1]; // dilimin sonunda yok (durum.bitis'ten ötesine bakılmaz)
    nokta[k] = vwapNoktasi(m[bas + k], liste[bas - s + k], Boolean(sonraki && sonraki.yeniDonem));
  }
  vwapSerisi.setData(nokta);
  return liste;
}

function vwapIlerle() {
  if (!gosterge.acik("vwap") || !vwapSon) return;
  const m = durum.mumlar[durum.i];
  const anahtar = DONEM[vwapCapa()];
  const yeniDonem = anahtar(m[0]) !== anahtar(durum.mumlar[durum.i - 1][0]);
  const pv = (yeniDonem ? 0 : vwapSon.pv) + tipik(m) * m[5];
  const v = (yeniDonem ? 0 : vwapSon.v) + m[5];
  const onceki = vwapSon;
  vwapSon = { deger: v > 0 ? pv / v : tipik(m), yeniDonem, pv, v };
  if (durum.bitis !== durum.i) return; // yeni mum grafikte değil
  // Yeni dönem: önceki dönemin son noktası (grafikteyse) saydam olur ki aradaki atlama çizilmesin.
  if (yeniDonem && durum.ofset <= durum.i - 1) vwapSerisi.update(vwapNoktasi(durum.mumlar[durum.i - 1], onceki, true));
  vwapSerisi.update(vwapNoktasi(m, vwapSon));
}

// Canlı mod: son mum (durum.i) yerinde değişti. Birikim yalnız son mumun döneminden yeniden hesaplanır (dönem başı
// ikili aramayla; gün VWAP'ında 15m'de ~96 mum), grafikteki son nokta yerinde güncellenir. Sonuç vwapKur'unkiyle aynı.
function vwapSonMum() {
  if (!gosterge.acik("vwap") || !vwapSon) return;
  const m = durum.mumlar, j = durum.i, capa = vwapCapa();
  vwapSon = vwapHesapla(m, j, capa, donemBasi(m, j, capa)).at(-1);
  if (durum.bitis === j) vwapSerisi.update(vwapNoktasi(m[j], vwapSon));
}

gosterge.ekle({
  kimlik: "vwap", ad: "Hacim Ağırlıklı Ortalama Fiyat", kod: "VWAP", tur: "hacim", sira: 10, varsayilanAcik: true,
  ozet: () => ({ gun: "Gün", hafta: "Hafta", ay: "Ay" })[vwapCapa()],
  kur: vwapKur,
  pencere: vwapDilimi,
  mum: vwapIlerle,
  sonMum: vwapSonMum,
  tema() { vwapSerisi.applyOptions({ color: masaRengi("gosterge-1") }); },
  // Menü bölümü: açma/kapama anahtarı ve dönem seçimi (Gün / Hafta / Ay).
  menu(kap) {
    kap.innerHTML = `<div class="gosterge-bas">
      ${gosterge.anahtar("vwap", "var(--m-gosterge-1)", "VWAP")}
      <div id="vwap-capa" class="secenekler" title="VWAP'ın sıfırlandığı dönem (UTC)">
        <input class="secenek" type="radio" name="vwap-capa" value="gun" aria-label="Gün">
        <input class="secenek" type="radio" name="vwap-capa" value="hafta" aria-label="Hafta">
        <input class="secenek" type="radio" name="vwap-capa" value="ay" aria-label="Ay">
      </div>
    </div>`;
    dinle(kap.querySelector("#vwap-capa"), "change", (e) => {
      ayar.capa = { ...ayar.capa, [durum.zd]: e.target.value };
      ayarKaydet();
      if (durum.mumlar) vwapKur();
      this.menuYaz();
    }, "vwap");
  },
  menuYaz() {
    const capa = vwapCapa();
    document.querySelectorAll('[name="vwap-capa"]').forEach((el) => (el.checked = el.value === capa));
  },
});

modulHazir("vwap");
