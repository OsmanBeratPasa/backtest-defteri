"use strict";

// Replay ekranı. Veri veri/<PARITE>_<ZD>.js dosyalarından gelir (veri_hazirla.py üretir).
// Temel kural: grafiğe yalnızca açılmış mumlar verilir. durum.i'den sonraki mumlar bellekte
// durur ama grafiğe hiç gönderilmez; sağa kaydırarak ya da yakınlaştırarak görülemez.

const LWC = LightweightCharts;
const ZD = { "15m": 900, "1h": 3600, "4h": 14400, "1D": 86400 }; // mum süresi, saniye
const KONUM_ANAHTARI = "backtest-replay-konum";

const durum = {
  parite: "BTCUSDT",
  zd: "4h",
  mumlar: null, // seçili parite/zaman diliminin bütün mumları: [zaman, a, y, d, k, hacim]
  i: -1,        // açılmış son mumun indeksi
  zamanlayici: null,
};

// Her yeni mum açıldığında ve grafik yeniden kurulduğunda çağrılan işlevler.
// VWAP, çizimler ve pozisyon kutusu kendilerini buraya kaydeder.
const dinleyiciler = { mum: [], kurulum: [] };
const yay = (olay) => dinleyiciler[olay].forEach((f) => f());

// ─── Grafik ──────────────────────────────────────────────────────────────────
// Renkler TradingView'in varsayılanları; grafik kütüphanesi CSS değişkenlerini okuyamadığı
// için açık ve koyu tema ayrı ayrı yazılı.
const RENKLER = {
  light: { zemin: "#ffffff", yazi: "#475569", izgara: "#f1f5f9", cizgi: "#e2e8f0",
           yukari: "#26a69a", asagi: "#ef5350", hacimY: "rgba(38,166,154,.35)", hacimA: "rgba(239,83,80,.35)" },
  dark:  { zemin: "#1d232a", yazi: "#a6adbb", izgara: "#232a32", cizgi: "#2e3640",
           yukari: "#26a69a", asagi: "#ef5350", hacimY: "rgba(38,166,154,.35)", hacimA: "rgba(239,83,80,.35)" },
};
const renkler = () => RENKLER[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];

const grafik = LWC.createChart($("#grafik"), {
  autoSize: true,
  localization: { locale: "tr-TR", dateFormat: "dd.MM.yyyy" },
  crosshair: { mode: LWC.CrosshairMode.Normal },
  rightPriceScale: { borderVisible: false },
  timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 15 },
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
    layout: { background: { color: r.zemin }, textColor: r.yazi, fontSize: 11 },
    grid: { vertLines: { color: r.izgara }, horzLines: { color: r.izgara } },
  });
  mumSerisi.applyOptions({ upColor: r.yukari, downColor: r.asagi, wickUpColor: r.yukari, wickDownColor: r.asagi });
  if (durum.mumlar) goster();
}
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => setTimeout(temaUygula));

const mumNoktasi = (m) => ({ time: m[0], open: m[1], high: m[2], low: m[3], close: m[4] });
const hacimNoktasi = (m) => ({ time: m[0], value: m[5], color: m[4] >= m[1] ? renkler().hacimY : renkler().hacimA });

// Açılmış mumların tamamını grafiğe yeniden verir. Mantıksal indeks = dizideki indeks,
// çünkü veri her zaman 0. mumdan başlatılıyor; çizimler bu indekse dayanır.
function goster() {
  const acik = durum.mumlar.slice(0, durum.i + 1);
  mumSerisi.setData(acik.map(mumNoktasi));
  hacimSerisi.setData(acik.map(hacimNoktasi));
}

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

async function yukleVeKonumla(parite, zd, saat) {
  durdur();
  try {
    durum.mumlar = await veriYukle(parite, zd);
  } catch {
    mesajGoster(`Veri dosyası bulunamadı: veri/${parite}_${zd}.js<br>Proje klasöründe <code>python veri_hazirla.py</code> çalıştır.`);
    return;
  }
  mesajGoster("");
  durum.parite = parite;
  durum.zd = zd;
  durum.i = saat != null ? saatteKonumla(saat) : varsayilanBaslangic();
  const ilkKapanis = durum.mumlar[0][0] + ZD[zd];
  if (saat != null && saat < ilkKapanis) {
    bildir(`${parite} ${zd} verisi ${zamanYaz(durum.mumlar[0][0])} tarihinden başlıyor; replay oradan başladı.`, "warning");
  }
  goster();
  grafik.timeScale().setVisibleLogicalRange({ from: durum.i - 150, to: durum.i + 15 });
  tarihSiniri();
  yay("kurulum");
  durumYaz();
}

// İlk açılışta, geçmişi görülebilecek kadar geride bir nokta: verinin ortası.
const varsayilanBaslangic = () => Math.min(durum.mumlar.length - 1, Math.max(300, Math.floor(durum.mumlar.length / 2)));

// ─── Oynatma ─────────────────────────────────────────────────────────────────
function ilerle() {
  if (durum.i >= durum.mumlar.length - 1) {
    durdur();
    bildir("Verinin sonuna gelindi.", "info");
    return;
  }
  durum.i++;
  const m = durum.mumlar[durum.i];
  mumSerisi.update(mumNoktasi(m));
  hacimSerisi.update(hacimNoktasi(m));
  yay("mum");
  durumYaz();
}

function oynat() {
  durdur();
  durum.zamanlayici = setInterval(ilerle, Number($("#hiz").value));
  $("#oynat").textContent = "⏸︎ Durdur";
}

function durdur() {
  clearInterval(durum.zamanlayici);
  durum.zamanlayici = null;
  $("#oynat").textContent = "▶︎ Oynat";
}

const oynatDurdur = () => (durum.zamanlayici ? durdur() : oynat());

// ─── Üst çubuk ───────────────────────────────────────────────────────────────
function zamanYaz(sn) {
  const g = new Date(sn * 1000).toISOString();
  const tarih = `${g.slice(8, 10)}.${g.slice(5, 7)}.${g.slice(0, 4)}`;
  return durum.zd === "1D" ? tarih : `${tarih} ${g.slice(11, 16)}`;
}

function durumYaz() {
  if (!durum.mumlar) return;
  $("#anlik-zaman").textContent = zamanYaz(durum.mumlar[durum.i][0]);
  $("#kalan").textContent = `UTC · ${durum.parite.replace(/USDT$/, "")} ${durum.zd}`;
  document.querySelectorAll("#zd-secici input").forEach((el) => (el.checked = el.value === durum.zd));
  $("#parite").value = durum.parite;
  try {
    localStorage.setItem(KONUM_ANAHTARI, JSON.stringify({ parite: durum.parite, zd: durum.zd, saat: replaySaati() }));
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
  `<input class="join-item btn btn-sm" type="radio" name="zd" value="${z}" aria-label="${z}">`).join("");

// Parite ya da zaman dilimi değişince replay saati korunur.
$("#parite").addEventListener("change", (e) => yukleVeKonumla(e.target.value, durum.zd, replaySaati()));
$("#zd-secici").addEventListener("change", (e) => yukleVeKonumla(durum.parite, e.target.value, replaySaati()));

$("#basla").addEventListener("click", () => {
  const v = $("#baslangic").value;
  if (!v) return bildir("Bir başlangıç tarihi seç.", "warning");
  // Seçilen günün UTC 00:00'ı: o günden önce kapanmış mumlar açılır, gün kendisi replay'de gelir.
  yukleVeKonumla(durum.parite, durum.zd, Date.parse(v + "T00:00:00Z") / 1000);
});

$("#oynat").addEventListener("click", oynatDurdur);
$("#sonraki").addEventListener("click", () => { durdur(); ilerle(); });
$("#hiz").addEventListener("change", () => { if (durum.zamanlayici) oynat(); });

document.addEventListener("keydown", (e) => {
  if (e.target.closest("input, select, textarea")) return;
  if (e.key === "ArrowRight") { e.preventDefault(); durdur(); ilerle(); }
  else if (e.key === " ") { e.preventDefault(); oynatDurdur(); }
});

// ─── Başlat ──────────────────────────────────────────────────────────────────
temaUygula();
(function () {
  let k = null;
  try { k = JSON.parse(localStorage.getItem(KONUM_ANAHTARI)); } catch { /* ilk açılış */ }
  if (k && ZD[k.zd] && VARSAYILAN_PARITELER.includes(k.parite)) yukleVeKonumla(k.parite, k.zd, k.saat);
  else yukleVeKonumla(durum.parite, durum.zd, null);
})();
