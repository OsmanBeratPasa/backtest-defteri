"use strict";

// Delta / CVD (Cumulative Volume Delta) göstergesi. js/gosterge/cekirdek.js'ten sonra yüklenir.
// Lightweight Charts v5.2.1 ayrı alt bölme (pane) desteğiyle mum başına delta histogramını
// (delta = 2 * alıcı - hacim) ve birikimli delta (CVD) çizgisini gösterir.
//
// Kurallar:
// - Yalnız 7. alanı (alıcı taraflı hacim, m[6]) olan mumlarda çizilir; sürüm 1 veride değer çizmez,
//   bölme oluşturmaz ve Göstergeler menüsünde "Bu veride alıcı hacmi yok" notunu gösterir.
// - Kapalıyken bölme hiç oluşmaz (ya da kapatınca kaldırılır); ana grafik bozulmaz.
// - Replay'de geleceği hesaba katmaz: yalnızca durum.i'ye (ve pencere dilimi için durum.bitis'e) kadar bakar.
// - Ayarlar: ayar.gosterge["cvd"] (varsayılan kapalı) ve ayar.cvdSifirlama ("gun" | "hafta" | "hic").
// - Etkin sıfırlama (cvdEtkinSifirlama): zaman dilimi sıfırlama döneminden büyük ya da eşitse bir üst döneme geçilir
//   (1D'de "gün" → "hafta", 1W'de "gün"/"hafta" → "hiç"); yoksa her mum yeni dönem sayılır ve bütün çizgi saydam
//   kalırdı. Seçim ayarda değişmez; menüde kısa not gösterilir.
// - Dönem kopukluğu: Lightweight Charts'ta i → i+1 parçasının rengi BAŞLANGIÇ noktasının (i) rengidir. Bu yüzden
//   saydamlık yeni dönemin ilk noktasına değil, önceki dönemin SON noktasına konur; dönemler arası dikey atlama çizilmez,
//   yeni dönemin ilk parçası görünür.
// - Canlı mod: sonMum() yalnız son mumun delta'sını ve CVD'sini yeniden hesaplar (ön toplam cvdSon'da).

const CVD_KIMLIK = "cvd";
const CVD_RENK = "gosterge-4";
const CVD_BOLME_ORAN = 0.3;
const CVD_SIFIRLAMALAR = ["gun", "hafta", "hic"];

// Dönem anahtarları (UTC). Hafta: 1 Ocak 1970 perşembe olduğundan +3 ile pazartesi başlar.
const CVD_DONEM = {
  gun: (t) => Math.floor(t / 86400),
  hafta: (t) => Math.floor((Math.floor(t / 86400) + 3) / 7),
  hic: () => 0,
};

const cvdSifirlamaSecim = () => (CVD_SIFIRLAMALAR.includes(ayar.cvdSifirlama) ? ayar.cvdSifirlama : "gun");
const CVD_DONEM_SN = { gun: 86400, hafta: 604800 };

/** Seçilen sıfırlamayı zaman dilimine göre etkin sıfırlamaya çevirir (mum süresi dönemden küçük olmalı). */
function cvdEtkinSifirlama(secim = cvdSifirlamaSecim(), mumSn = typeof ZD === "object" && durum ? ZD[durum.zd] : 0) {
  let s = secim;
  if (s === "gun" && mumSn >= CVD_DONEM_SN.gun) s = "hafta";
  if (s === "hafta" && mumSn >= CVD_DONEM_SN.hafta) s = "hic"; // zincirlenir: 1W'de "gün" de "hiç"e iner
  return s;
}
const cvdAliciVar = (m) => Array.isArray(m) && m.length >= 7 && Number.isFinite(m[5]) && Number.isFinite(m[6]);

// ─── Saf hesap ───────────────────────────────────────────────────────────────
/** Bir mumun delta değerini hesaplar: 2 * alıcı - hacim (yoksa null). */
function cvdDelta(m) {
  return cvdAliciVar(m) ? 2 * m[6] - m[5] : null;
}

/** j. mumun sıfırlama dönemindeki ilk mumun indeksini ikili aramayla bulur. */
function cvdDonemBasi(mumlar, j, sifirlama) {
  if (sifirlama === "hic" || j <= 0) return 0;
  const anahtar = CVD_DONEM[sifirlama] || CVD_DONEM.gun;
  const k = anahtar(mumlar[j][0]);
  let lo = 0;
  let hi = j;
  while (lo < hi) {
    const orta = (lo + hi) >> 1;
    if (anahtar(mumlar[orta][0]) < k) lo = orta + 1;
    else hi = orta;
  }
  return lo;
}

/**
 * [baslangic, bitis] aralığındaki mumlar için delta ve CVD değerlerini hesaplar.
 * bitis'ten sonraki mumlara bakmaz; alıcı hacmi olmayan mumlarda null üretir.
 */
function cvdHesapla(mumlar, bitis, sifirlama = "gun", baslangic = 0, baslangicToplam = 0) {
  if (!Array.isArray(mumlar) || !mumlar.length) return [];
  const son = Math.min(bitis, mumlar.length - 1);
  const bas = Math.max(0, baslangic);
  if (son < bas) return [];
  const anahtar = CVD_DONEM[sifirlama] || CVD_DONEM.gun;
  const sonuc = new Array(son - bas + 1);
  let toplam = baslangicToplam;
  let onceki = null;

  for (let j = bas; j <= son; j++) {
    const m = mumlar[j];
    const k = anahtar(m[0]);
    const yeniDonem = onceki !== null && k !== onceki;
    if (k !== onceki) {
      if (yeniDonem) toplam = 0;
      onceki = k;
    }
    const delta = cvdDelta(m);
    if (delta == null) {
      sonuc[j - bas] = null;
      continue;
    }
    toplam += delta;
    sonuc[j - bas] = { delta, cvd: toplam, yeniDonem };
  }
  return sonuc;
}

/** Yalnızca 0..son aralığına bakarak veride alıcı hacmi olup olmadığını denetler. */
function cvdVeriVar(mumlar = durum.mumlar, son = durum.i) {
  if (!Array.isArray(mumlar) || !mumlar.length || son < 0) return false;
  const ust = Math.min(son, mumlar.length - 1);
  if (cvdAliciVar(mumlar[ust]) || cvdAliciVar(mumlar[0])) return true;
  for (let j = ust - 1; j > 0; j--) {
    if (cvdAliciVar(mumlar[j])) return true;
  }
  return false;
}

// ─── Renkler ve LWC bölme yaşam döngüsü ──────────────────────────────────────
let cvdBolme = null;
let cvdDeltaSerisi = null;
let cvdCizgiSerisi = null;
let cvdSon = null; // son açık mumdaki (durum.i) birikim

function cvdRenkler() {
  const cizgi = masaRengi(CVD_RENK);
  const kazanc = masaRengi("kazanc");
  const zarar = masaRengi("zarar");
  const cizgiRengi = masaRengi("cizgi");
  const vurgu = masaRengi("vurgu");
  return {
    cizgi,
    arti: masaRgba(kazanc, 0.4),
    eksi: masaRgba(zarar, 0.4),
    ayrac: cizgiRengi,
    ayracUst: masaRgba(vurgu, 0.5),
  };
}

function cvdBolmeAc() {
  if (cvdBolme && cvdDeltaSerisi && cvdCizgiSerisi) return;
  const rk = cvdRenkler();
  grafik.applyOptions({
    layout: { panes: { separatorColor: rk.ayrac, separatorHoverColor: rk.ayracUst } },
  });
  cvdBolme = grafik.addPane(false);
  const idx = cvdBolme.paneIndex();
  cvdBolme.setStretchFactor(CVD_BOLME_ORAN);

  cvdDeltaSerisi = grafik.addSeries(LWC.HistogramSeries, {
    priceScaleId: "cvd-delta",
    priceFormat: { type: "volume" },
    lastValueVisible: false,
    priceLineVisible: false,
    crosshairMarkerVisible: false,
  }, idx);
  cvdDeltaSerisi.priceScale().applyOptions({ scaleMargins: { top: 0.15, bottom: 0.15 } });

  cvdCizgiSerisi = grafik.addSeries(LWC.LineSeries, {
    priceScaleId: "right",
    priceFormat: { type: "volume" },
    color: rk.cizgi,
    lineWidth: 2,
    priceLineVisible: false,
    lastValueVisible: true,
    crosshairMarkerVisible: false,
    title: "CVD",
  }, idx);
  cvdCizgiSerisi.priceScale().applyOptions({ scaleMargins: { top: 0.12, bottom: 0.12 } });
}

function cvdBolmeKaldir() {
  cvdSon = null;
  if (!cvdBolme && !cvdDeltaSerisi && !cvdCizgiSerisi) return;
  kilitli(() => {
    if (cvdDeltaSerisi) {
      grafik.removeSeries(cvdDeltaSerisi);
      cvdDeltaSerisi = null;
    }
    if (cvdCizgiSerisi) {
      grafik.removeSeries(cvdCizgiSerisi);
      cvdCizgiSerisi = null;
    }
    if (cvdBolme) {
      const idx = cvdBolme.paneIndex();
      if (idx > 0 && idx < grafik.panes().length && grafik.panes()[idx].getSeries().length === 0) {
        grafik.removePane(idx);
      }
      cvdBolme = null;
    }
  });
}

// ─── Hesap + seri güncelleme ──────────────────────────────────────────────────
function cvdOnToplam(mumlar, bas) {
  let toplam = 0;
  for (let j = 0; j < bas; j++) {
    const d = cvdDelta(mumlar[j]);
    if (d != null) toplam += d;
  }
  return toplam;
}

function cvdSonHesapla() {
  const m = durum.mumlar;
  if (!m || durum.i < 0) return null;
  const sif = cvdEtkinSifirlama();
  const s = cvdDonemBasi(m, durum.i, sif);
  const liste = cvdHesapla(m, durum.i, sif, s);
  for (let k = liste.length - 1; k >= 0; k--) {
    if (liste[k]) return { zaman: m[s + k][0], cvd: liste[k].cvd, delta: liste[k].delta, yeniDonem: liste[k].yeniDonem };
  }
  return null;
}

function cvdDilimi() {
  if (!gosterge.acik(CVD_KIMLIK) || !durum.mumlar || durum.bitis < durum.ofset || !cvdVeriVar()) return;
  if (!cvdBolme) cvdBolmeAc();
  const m = durum.mumlar;
  const bas = durum.ofset;
  const bit = Math.min(durum.bitis, durum.i);
  const sif = cvdEtkinSifirlama();

  let liste;
  let kayma;
  if (sif === "hic") {
    liste = cvdHesapla(m, bit, "hic", bas, cvdOnToplam(m, bas));
    kayma = 0;
  } else {
    const s = cvdDonemBasi(m, bas, sif);
    liste = cvdHesapla(m, bit, sif, s);
    kayma = bas - s;
  }

  const rk = cvdRenkler();
  const deltaNokta = [];
  const cvdNokta = [];
  for (let k = 0; k <= bit - bas; k++) {
    const o = liste[kayma + k];
    if (!o) continue;
    const t = m[bas + k][0];
    deltaNokta.push({ time: t, value: o.delta, color: o.delta >= 0 ? rk.arti : rk.eksi });
    if (o.yeniDonem && cvdNokta.length) cvdNokta[cvdNokta.length - 1].color = "transparent"; // önceki dönemin son noktası
    cvdNokta.push({ time: t, value: o.cvd });
  }

  cvdDeltaSerisi.setData(deltaNokta);
  cvdCizgiSerisi.setData(cvdNokta);

  if (bit === durum.i) {
    for (let k = liste.length - 1; k >= 0; k--) {
      if (liste[k]) {
        cvdSon = { zaman: m[bit][0], cvd: liste[k].cvd, delta: liste[k].delta, yeniDonem: liste[k].yeniDonem };
        break;
      }
    }
  }
}

function cvdKur() {
  cvdSon = null;
  if (!gosterge.acik(CVD_KIMLIK) || !cvdVeriVar()) {
    cvdBolmeKaldir();
    cvdMenuYaz();
    return;
  }
  kilitli(() => {
    cvdBolmeAc();
    cvdDilimi();
  });
  if (durum.bitis < durum.i) cvdSon = cvdSonHesapla();
  cvdMenuYaz();
}

function cvdIlerle() {
  if (!gosterge.acik(CVD_KIMLIK) || !durum.mumlar || durum.i < 0) return;
  const m = durum.mumlar[durum.i];
  const delta = cvdDelta(m);
  if (delta == null) return;
  if (!cvdBolme || !cvdSon) {
    cvdKur();
    return;
  }
  const sif = cvdEtkinSifirlama();
  const anahtar = CVD_DONEM[sif] || CVD_DONEM.gun;
  const yeniDonem = durum.i > 0 && anahtar(m[0]) !== anahtar(durum.mumlar[durum.i - 1][0]);
  const cvd = (yeniDonem ? 0 : cvdSon.cvd) + delta;
  const onceki = cvdSon;
  cvdSon = { zaman: m[0], cvd, delta, yeniDonem };
  // Yeni dönem açıldı: önceki dönemin son noktası (grafikteyse) saydam olur ki aradaki atlama çizilmesin.
  if (yeniDonem && durum.bitis === durum.i && durum.ofset <= durum.i - 1 && onceki.zaman === durum.mumlar[durum.i - 1][0]) {
    cvdCizgiSerisi.update({ time: onceki.zaman, value: onceki.cvd, color: "transparent" });
  }
  cvdSonYaz(m, cvdSon);
}

function cvdSonYaz(m, o) {
  if (durum.bitis !== durum.i) return;
  const rk = cvdRenkler();
  cvdDeltaSerisi.update({ time: m[0], value: o.delta, color: o.delta >= 0 ? rk.arti : rk.eksi });
  cvdCizgiSerisi.update({ time: m[0], value: o.cvd });
}

// Canlı mod: son mum (durum.i) yerinde değişti. Önceki mumların birikimi cvdSon'dan (cvd - delta) alınır; yalnız son mum
// yeniden hesaplanır. Sonuç cvdKur'unkiyle aynıdır. Ön durum yoksa ya da son mumda alıcı hacmi yoksa cvdKur'a düşer.
function cvdSonMum() {
  if (!gosterge.acik(CVD_KIMLIK) || !durum.mumlar || durum.i < 0) return;
  const m = durum.mumlar[durum.i];
  const delta = cvdDelta(m);
  if (delta == null || !cvdBolme || !cvdSon || cvdSon.zaman !== m[0]) {
    cvdKur();
    return;
  }
  cvdSon = { zaman: m[0], cvd: cvdSon.cvd - cvdSon.delta + delta, delta, yeniDonem: cvdSon.yeniDonem };
  cvdSonYaz(m, cvdSon);
}

function cvdTema() {
  const rk = cvdRenkler();
  grafik.applyOptions({
    layout: { panes: { separatorColor: rk.ayrac, separatorHoverColor: rk.ayracUst } },
  });
  if (cvdCizgiSerisi) {
    cvdCizgiSerisi.applyOptions({ color: rk.cizgi });
    kilitli(() => cvdDilimi());
  }
}

function cvdMenuYaz() {
  const sif = cvdSifirlamaSecim();
  document.querySelectorAll('[name="cvd-sifirlama"]').forEach((el) => {
    el.checked = el.value === sif;
  });
  const bilgi = document.querySelector("#cvd-bilgi");
  if (!bilgi) return;
  const veriYok = !!durum.mumlar && !cvdVeriVar();
  const etkin = cvdEtkinSifirlama(sif);
  const not = veriYok ? "Bu veride alıcı hacmi yok"
    : etkin !== sif ? `${durum.zd}'de ${sif === "gun" ? "günlük" : "haftalık"} sıfırlama anlamsız; ${etkin === "hafta" ? "haftalık" : "sıfırlamasız"} kullanılıyor`
    : "";
  bilgi.textContent = not;
  bilgi.hidden = !not;
}

// ─── Kayıt ───────────────────────────────────────────────────────────────────
gosterge.ekle({
  kimlik: CVD_KIMLIK,
  ad: "Birikimli Hacim Deltası (Delta / CVD)",
  kod: "CVD",
  tur: "hacim",
  ozet: () => ({ gun: "Gün", hafta: "Hafta", hic: "Sıfırlamasız" })[cvdEtkinSifirlama()],
  bolmeSerisi: () => cvdCizgiSerisi,
  sira: 50,
  varsayilanAcik: false,
  kur: cvdKur,
  pencere: cvdDilimi,
  mum: cvdIlerle,
  sonMum: cvdSonMum,
  tema: cvdTema,
  menu(kap) {
    kap.innerHTML = `<div class="gosterge-bas">
      ${gosterge.anahtar(CVD_KIMLIK, `var(--m-${CVD_RENK})`, "Delta / CVD")}
    </div>
    <div class="gosterge-bas" style="margin-top:8px">
      <span class="ikincil">Sıfırlama (UTC)</span>
      <div id="cvd-sifirlama" class="secenekler" title="CVD'nin sıfırlandığı dönem (UTC)">
        <input class="secenek" type="radio" name="cvd-sifirlama" value="gun" aria-label="Gün">
        <input class="secenek" type="radio" name="cvd-sifirlama" value="hafta" aria-label="Hafta">
        <input class="secenek" type="radio" name="cvd-sifirlama" value="hic" aria-label="Hiç">
      </div>
    </div>
    <p id="cvd-bilgi" class="gosterge-not" hidden></p>`;
    dinle(kap.querySelector("#cvd-sifirlama"), "change", (e) => {
      ayar.cvdSifirlama = e.target.value;
      ayarKaydet();
      if (durum.mumlar) cvdKur();
      cvdMenuYaz();
    }, CVD_KIMLIK);
  },
  menuYaz: cvdMenuYaz,
});

modulHazir("cvd");
