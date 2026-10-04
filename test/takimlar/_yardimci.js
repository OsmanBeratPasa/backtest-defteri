"use strict";

// Takımların ortak yardımcıları. Takım değildir (adı .test.js ile bitmez); takımlar require eder.
// Sayfanın yalnızca ortak arayüzüne (GELISTIRME.md) yaslanır: durum, ZD, diziX, mumSerisi, grafik,
// gorunenDizi, cizim.depo … Böylece dosyalar yeniden bölünse de takımlar aynı kalır.

const DEPO = {
  defter: "backtest-defteri-v1", cizim: "backtest-replay-cizimler", ayar: "backtest-replay-ayar",
  konum: "backtest-replay-konum", oturum: "backtest-replay-oturum",
};

// Belirli bir sahne. Veri dosyaları güncellendikçe sonlarına mum eklenir, eski mumlar değişmez; bu yüzden
// takımlar verinin sonuna değil sabit bir tarihe bakar. SAAT replay saatidir (açılmış son mumun kapanışı):
// 10.01.2024 00:00 UTC → 4h'te son açık mum 09.01.2024 20:00.
const SAAT = Date.UTC(2024, 0, 10) / 1000;
const replayKonumu = (ek = {}) => ({ parite: "BTCUSDT", zd: "4h", replay: true, saat: SAAT, ...ek });

const depoYaz = (s, depo) => s.calistir((d) => {
  for (const [a, v] of Object.entries(d)) {
    if (v == null) localStorage.removeItem(a);
    else localStorage.setItem(a, typeof v === "string" ? v : JSON.stringify(v));
  }
}, depo);
const depoOku = (s, anahtar) => s.calistir((a) => JSON.parse(localStorage.getItem(a)), anahtar);

async function hazirBekle(s) {
  await s.bekleKosul(() => typeof durum !== "undefined" && !!durum.mumlar, { ad: "veri yüklendi", sure: 20000 });
  await s.kare(3);
}
// Parite/zaman dilimi değişimi bitene kadar bekler (veri dosyası ilk kez yükleniyorsa birkaç yüz ms sürer).
async function veriBekle(s, parite, zd) {
  await s.bekleKosul((p, z) => durum.parite === p && durum.zd === z && !!durum.mumlar && window.VERI?.[`${p}_${z}`] === durum.mumlar,
    { ad: `veri ${parite} ${zd}`, sure: 20000 }, parite, zd);
  await s.kare(3);
}

// Sayfayı açar ve veriyi bekler. depo verilirse ({ anahtar: değer }) tarayıcı deposuna yazılır ve sayfa onunla
// yeniden açılır (kullanıcının önceki oturumdan kalan deposu gibi).
async function ac(t, depo) {
  const s = await t.sayfa("replay.html");
  if (depo) { await depoYaz(s, depo); await s.yenile(); }
  await hazirBekle(s);
  return s;
}
async function yenile(s) {
  await s.yenile();
  await hazirBekle(s);
}

// j. mumun x'i ve grafik yüksekliğinin `oran`ındaki y: sayfa pikseli (tam sayı), oradaki zaman ve fiyat.
// Buraya tıklanınca oluşan çizim noktası { t, p } olmalıdır (tıklama en yakın muma yapışır).
const yer = (s, j, oran) => s.calistir((j, oran) => {
  const r = document.querySelector("#grafik").getBoundingClientRect();
  const x = Math.round(r.left + diziX(j)), y = Math.round(r.top + r.height * oran);
  return { x, y, j, t: durum.mumlar[j][0], p: mumSerisi.coordinateToPrice(y - r.top) };
}, j, oran);
// j. mum ve p fiyatının sayfadaki yeri (tam piksel).
const nokta = (s, j, p) => s.calistir((j, p) => {
  const r = document.querySelector("#grafik").getBoundingClientRect();
  return { x: Math.round(r.left + diziX(j)), y: Math.round(r.top + mumSerisi.priceToCoordinate(p)) };
}, j, p);
// Sayfadaki y pikselinin fiyatı.
const fiyat = (s, y) => s.calistir((y) => mumSerisi.coordinateToPrice(y - document.querySelector("#grafik").getBoundingClientRect().top), y);
// t anının (saniye) dizi indeksi, sayfadaki çeviriden bağımsız hesap: t'yi içeren mum + mum içindeki oran.
const zamanIndeksi = (s, t) => s.calistir((t) => {
  const m = durum.mumlar, sure = ZD[durum.zd];
  let j = 0;
  for (let k = 0; k < m.length && m[k][0] <= t; k++) j = k;
  return j + Math.min(1, (t - m[j][0]) / sure);
}, t);

// Seçiciyi (select) değiştirir. Yerli açılır liste penceresiz tarayıcıda tıklanamaz; değer yazılıp
// kullanıcının seçimiyle aynı olay (change) gönderilir.
const sec = (s, secici, deger) => s.calistir((sc, d) => {
  const el = document.querySelector(sc);
  el.value = d;
  el.dispatchEvent(new Event("change", { bubbles: true }));
}, secici, deger);
// Bir kutunun (input) değerini yazar ve input olayını gönderir (renk ve tarih kutuları klavyeyle yazılamaz).
const degerYaz = (s, secici, deger) => s.calistir((sc, d) => {
  const el = document.querySelector(sc);
  el.value = d;
  el.dispatchEvent(new Event("input", { bubbles: true }));
}, secici, deger);

const bildirimler = (s) => s.calistir(() => [...document.querySelectorAll("#toast .alert")].map((e) => e.textContent));
const gorunur = (s, secici) => s.calistir((sc) => {
  const el = document.querySelector(sc);
  return !!el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0;
}, secici);
const metin = (s, secici) => s.calistir((sc) => document.querySelector(sc)?.textContent.trim().replace(/\s+/g, " ") ?? null, secici);

// Paritenin çizimleri (depodaki hâliyle, kopya).
const cizimListesi = (s, parite = "BTCUSDT") => s.calistir((p) => JSON.parse(JSON.stringify(cizim.depo[p] || [])), parite);

// ortak.js'teki fmtR'nin bağımsız eşi: işaret, iki ondalık, Türkçe virgül, sonda R.
function rYaz(r) {
  const isaret = r > 0.004 ? "+" : r < -0.004 ? "−" : "";
  return isaret + Math.abs(r).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "R";
}
// R hesabının bağımsız eşi (plan: 1R = |giriş − stop|, maliyet = %1 × giriş ÷ 1R).
function rHesapla({ yon, giris, stop, cikis }) {
  const risk = Math.abs(giris - stop), k = yon === "long" ? 1 : -1;
  const brut = (k * (cikis - giris)) / risk, maliyet = (0.01 * giris) / risk;
  return { risk, brut, maliyet, net: brut - maliyet };
}

module.exports = {
  DEPO, SAAT, replayKonumu, depoYaz, depoOku, hazirBekle, veriBekle, ac, yenile,
  yer, nokta, fiyat, zamanIndeksi, sec, degerYaz, bildirimler, gorunur, metin, cizimListesi, rYaz, rHesapla,
};
