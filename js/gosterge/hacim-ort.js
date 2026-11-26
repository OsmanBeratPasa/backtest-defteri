"use strict";

// Hacim ortalaması göstergesi. js/gosterge/cekirdek.js'ten sonra yüklenir.
// Hacim çubuklarının üstünde, aynı fiyat ölçeğinde (priceScaleId: "hacim") son N mumun
// hacminin basit hareketli ortalamasını çizer. İlk N - 1 mumda değer üretmez.
// Replay açıkken yalnızca açılmış mumlara (0..durum.i) bakar; gelecekteki mumları hesaba katmaz.

const HO_KIMLIK = "hacim-ort";
const HO_VARSAYILAN = 20;
const HO_MIN = 1;
const HO_MAX = 500;
const HO_RENK = "gosterge-4";   // çapalı VWAP'ın gosterge-3'ünden ayrı

// ─── Saf hesap ───────────────────────────────────────────────────────────────
function hacimOrtUzunlukSinirla(uzunluk) {
  const n = Number(uzunluk);
  return Number.isInteger(n) && n >= HO_MIN && n <= HO_MAX ? n : HO_VARSAYILAN;
}

// j. mumdaki N uzunluklu basit hacim ortalaması; ilk N - 1 mumda null. j'den sonraki mumlara bakmaz.
function hacimOrtTek(mumlar, j, uzunluk) {
  const n = hacimOrtUzunlukSinirla(uzunluk);
  if (!Array.isArray(mumlar) || j < n - 1 || j < 0 || j >= mumlar.length) return null;
  let toplam = 0;
  for (let k = j - n + 1; k <= j; k++) toplam += mumlar[k][5];
  return toplam / n;
}

// [baslangic, bitis] aralığındaki mumlar için hacim ortalaması dizisi; bitis'ten sonrasına bakmaz.
function hacimOrtHesapla(mumlar, bitis, uzunluk, baslangic = 0) {
  if (!Array.isArray(mumlar) || !mumlar.length) return [];
  const n = hacimOrtUzunlukSinirla(uzunluk);
  const son = Math.min(bitis, mumlar.length - 1);
  const bas = Math.max(0, baslangic);
  if (son < bas) return [];
  const sonuc = new Array(son - bas + 1);
  for (let j = bas; j <= son; j++) sonuc[j - bas] = hacimOrtTek(mumlar, j, n);
  return sonuc;
}

// ─── Ayar ve seri ────────────────────────────────────────────────────────────
const hacimOrtUzunluk = () => {
  const v = ayar.hacimOrtUzunluk;
  return typeof v === "number" && Number.isInteger(v) && v >= HO_MIN && v <= HO_MAX ? v : HO_VARSAYILAN;
};

// Hacim çubuklarıyla aynı ölçekte ve hacimSerisi'nden sonra eklendiği için çubukların üstünde çizilir.
const hacimOrtSerisi = grafik.addSeries(LWC.LineSeries, {
  priceScaleId: "hacim",
  priceFormat: { type: "volume" },
  color: masaRengi(HO_RENK),
  lineWidth: 2,
  priceLineVisible: false,
  lastValueVisible: false,
  crosshairMarkerVisible: false,
  visible: false,
});

function hacimOrtKur() {
  const acik = gosterge.acik(HO_KIMLIK);
  hacimOrtSerisi.applyOptions({ visible: acik });
  if (!acik) return hacimOrtSerisi.setData([]);
  hacimOrtDilimi();
}

function hacimOrtDilimi() {
  if (!gosterge.acik(HO_KIMLIK) || !durum.mumlar || durum.bitis < durum.ofset) return;
  const m = durum.mumlar, bas = durum.ofset, bit = Math.min(durum.bitis, durum.i), n = hacimOrtUzunluk();
  const degerler = hacimOrtHesapla(m, bit, n, bas);
  const nokta = [];
  for (let k = 0; k < degerler.length; k++) {
    if (degerler[k] != null) nokta.push({ time: m[bas + k][0], value: degerler[k] });
  }
  hacimOrtSerisi.setData(nokta);
}

function hacimOrtIlerle() {
  if (!gosterge.acik(HO_KIMLIK) || !durum.mumlar || durum.bitis !== durum.i) return;
  const deger = hacimOrtTek(durum.mumlar, durum.i, hacimOrtUzunluk());
  if (deger != null) hacimOrtSerisi.update({ time: durum.mumlar[durum.i][0], value: deger });
}

gosterge.ekle({
  kimlik: HO_KIMLIK,
  ad: "Hacim Ortalaması",
  kod: "VOL MA",
  tur: "hacim",
  ozet: () => String(hacimOrtUzunluk()),
  sira: 40,
  varsayilanAcik: false,
  kur: hacimOrtKur,
  pencere: hacimOrtDilimi,
  mum: hacimOrtIlerle,
  tema() { hacimOrtSerisi.applyOptions({ color: masaRengi(HO_RENK) }); },
  menu(kap) {
    kap.innerHTML = `${gosterge.anahtar(HO_KIMLIK, `var(--m-${HO_RENK})`, "Hacim ortalaması")}
      <div class="gosterge-bas" style="margin-top:8px">
        <label for="hacim-ort-uzunluk" class="ikincil">Uzunluk (mum)</label>
        <input id="hacim-ort-uzunluk" type="number" class="girdi kucuk" min="${HO_MIN}" max="${HO_MAX}" step="1" inputmode="numeric">
      </div>`;
    const el = kap.querySelector("#hacim-ort-uzunluk");
    const oku = () => {
      const ham = el.value.trim(), v = Number(ham);
      return { v, gecerli: ham !== "" && Number.isInteger(v) && v >= HO_MIN && v <= HO_MAX };
    };
    dinle(el, "input", () => {
      const { v, gecerli } = oku();
      el.classList.toggle("hatali", !gecerli);
      if (gecerli) {
        ayar.hacimOrtUzunluk = v;
        ayarKaydet();
        if (durum.mumlar) hacimOrtKur();
      }
    }, HO_KIMLIK);
    dinle(el, "change", () => {
      const { v, gecerli } = oku();
      if (gecerli && v !== hacimOrtUzunluk()) {
        ayar.hacimOrtUzunluk = v;
        ayarKaydet();
        if (durum.mumlar) hacimOrtKur();
      }
      this.menuYaz();
    }, HO_KIMLIK);
  },
  menuYaz() {
    const el = document.querySelector("#hacim-ort-uzunluk");
    if (!el) return;
    el.value = hacimOrtUzunluk();
    el.classList.remove("hatali");
  },
});

modulHazir("hacim-ort");
