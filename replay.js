"use strict";

// Replay ekranı. Veri veri/<PARITE>_<ZD>.js dosyalarından gelir (veri_hazirla.py üretir).
// İki hâl var:
//  - Replay kapalı: grafik bütün veriyi gösterir (durum.i = son mum), normal bir grafik gibi.
//  - Replay açık: grafiğe yalnızca açılmış mumlar verilir. durum.i'den sonraki mumlar bellekte
//    durur ama grafiğe hiç gönderilmez; sağa kaydırarak ya da yakınlaştırarak görülemez.
// Replay, "Replay" düğmesine basıp grafikte bir mum tıklanarak başlar (TradingView'deki gibi).

const LWC = LightweightCharts;
const ZD = { "15m": 900, "1h": 3600, "4h": 14400, "1D": 86400 }; // mum süresi, saniye
const KONUM_ANAHTARI = "backtest-replay-konum";
const GECMIS_MUM = 300; // veri başına yakın başlanırsa solda bırakılacak en az mum

const durum = {
  parite: "BTCUSDT",
  zd: "4h",
  mumlar: null, // seçili parite/zaman diliminin bütün mumları: [zaman, a, y, d, k, hacim]
  i: -1,        // açılmış son mumun indeksi (replay kapalıyken verinin son mumu)
  replay: false, // replay açık mı
  secim: false,  // "Replay"e basıldı, başlangıç mumu seçiliyor
  zamanlayici: null,
};

// Her yeni mum açıldığında ve grafik yeniden kurulduğunda çağrılan işlevler.
// VWAP, çizimler ve pozisyon kutusu kendilerini buraya kaydeder.
const dinleyiciler = { mum: [], kurulum: [] };
// Parite/zaman dilimi/başlangıç değişikliğini engelleyen koşullar (ör. açık işlem). Mesaj döndüren engeller.
const engeller = [];
function engelVar() {
  const mesaj = engeller.map((f) => f()).find(Boolean);
  if (mesaj) { bildir(mesaj, "warning"); durumYaz(); }
  return !!mesaj;
}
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
    goster();
    const g = gorunenGenislik();
    const orta = merkez != null ? saatteKonumla(merkez) : durum.i - g / 2 + 15;
    grafik.timeScale().setVisibleLogicalRange({ from: orta - g / 2, to: orta + g / 2 });
    tarihSiniri();
    yay("kurulum");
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
  goster();
  sagaYasla();
  tarihSiniri();
  yay("kurulum");
  durumYaz();
}

// Ekranda görünen mum sayısı; yakınlaştırma düzeyi korunsun diye (ilk açılışta 165).
function gorunenGenislik() {
  const r = grafik.timeScale().getVisibleLogicalRange();
  return r && isFinite(r.to - r.from) && r.to - r.from > 10 ? r.to - r.from : 165;
}
// Son açık mum sağda, önünde 15 mumluk boşluk kalacak biçimde görünüm.
function sagaYasla() {
  const g = gorunenGenislik();
  grafik.timeScale().setVisibleLogicalRange({ from: durum.i + 15 - g, to: durum.i + 15 });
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
  $("#replay-sec").classList.add("btn-active");
  bildir("Replay'in başlayacağı mumu grafikte tıkla. Vazgeçmek için Esc.", "info");
}

function secimIptal() {
  if (!durum.secim) return;
  durum.secim = false;
  secimDurumu.l = null;
  $("#grafik").style.cursor = "";
  $("#replay-sec").classList.remove("btn-active");
  secimKatmani.guncelle();
}

function replayBaslat(l) {
  const son = durum.mumlar.length - 1;
  // En az birkaç mum geçmiş (göstergeler için) ve en az bir mum gelecek (ilerlemek için) kalmalı.
  const i = Math.max(Math.min(20, son), Math.min(son - 1, Math.round(l)));
  secimIptal();
  durum.replay = true;
  durum.i = i;
  goster();
  sagaYasla();
  tarihSiniri();
  yay("kurulum");
  durumYaz();
}

function replayBitir() {
  if (engelVar()) return;
  durdur();
  const saat = durum.mumlar[durum.i][0];
  durum.replay = false;
  yukleVeKonumla(durum.parite, durum.zd, null, saat);
}

// Seçim sırasında çizim araçları devre dışı (cizim.js durum.secim'e bakar); bu dinleyiciler yakalama
// evresinde çalışır, grafiğin kendi kaydırması ise bozulmaz.
$("#grafik").addEventListener("pointermove", (e) => {
  if (!durum.secim) return;
  const r = $("#grafik").getBoundingClientRect();
  const l = grafik.timeScale().coordinateToLogical(e.clientX - r.left);
  secimDurumu.l = l == null ? null : Math.max(0, Math.min(durum.i, Math.round(l)));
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
          const ts = grafik.timeScale();
          const x = ts.logicalToCoordinate(secimDurumu.l);
          if (x == null) return;
          const yarim = (ts.logicalToCoordinate(secimDurumu.l + 1) - x) / 2 || 0;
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
  const m = durum.mumlar[durum.i];
  mumSerisi.update(mumNoktasi(m));
  hacimSerisi.update(hacimNoktasi(m));
  yay("mum");
  durumYaz();
}

function oynat() {
  if (!durum.replay) return bildir("Önce Replay'e bas ve başlangıç mumunu seç.", "info");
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
  $("#anlik-zaman").textContent = durum.replay ? zamanYaz(durum.mumlar[durum.i][0]) : "Replay kapalı";
  $("#kalan").textContent = `UTC · ${durum.parite.replace(/USDT$/, "")} ${durum.zd}`;
  $("#replay-sec").querySelector("span").textContent = durum.replay ? "Başlangıç seç" : "Replay";
  $("#replay-sec").classList.toggle("btn-primary", !durum.replay);
  $("#replay-sec").classList.toggle("btn-ghost", durum.replay);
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
  `<input class="join-item btn btn-sm" type="radio" name="zd" value="${z}" aria-label="${z}">`).join("");

// Ekranın ortasındaki an: replay kapalıyken parite/zaman dilimi değişince görünüm buraya döner.
function ekranOrtasi() {
  const r = grafik.timeScale().getVisibleLogicalRange();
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

// Tarihe git: grafiği o güne kaydırır. Replay açıkken yalnızca geriye; ileri gizli.
$("#git").addEventListener("click", () => {
  const v = $("#baslangic").value;
  if (!v) return bildir("Bir tarih seç.", "warning");
  const saat = Date.parse(v + "T00:00:00Z") / 1000;
  if (durum.replay && saat > durum.mumlar[durum.i][0]) return bildir("Replay'de ileriye gidilemez; o kısım henüz açılmadı.", "warning");
  const hedef = saat < durum.mumlar[0][0] + ZD[durum.zd] ? 0 : saatteKonumla(saat);
  const g = gorunenGenislik();
  grafik.timeScale().setVisibleLogicalRange({ from: hedef - g / 2, to: hedef + g / 2 });
});

$("#replay-sec").addEventListener("click", () => (durum.secim ? secimIptal() : replaySec()));
$("#replay-bitir").addEventListener("click", replayBitir);
$("#oynat").addEventListener("click", oynatDurdur);
$("#sonraki").addEventListener("click", () => { durdur(); ilerle(); });
$("#hiz").addEventListener("change", () => { if (durum.zamanlayici) oynat(); });

document.addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, select, textarea")) return;
  if (e.key === "Escape" && durum.secim) secimIptal();
  else if (e.key === "ArrowRight") { e.preventDefault(); durdur(); ilerle(); }
  else if (e.key === " ") { e.preventDefault(); oynatDurdur(); }
});

// ─── VWAP ────────────────────────────────────────────────────────────────────
// Hacim ağırlıklı ortalama fiyat. Her mumun tipik fiyatı (y + d + k) / 3, hacmiyle
// ağırlıklandırılıp dönem başından itibaren biriktirilir: VWAP = Σ(tipik × hacim) / Σ hacim.
// Yalnızca açılmış mumlardan hesaplanır, geleceğe bakmaz.
const AYAR_ANAHTARI = "backtest-replay-ayar";
const ayar = (() => {
  try { return { vwap: true, ...JSON.parse(localStorage.getItem(AYAR_ANAHTARI)) }; }
  catch { return { vwap: true }; }
})();
const ayarKaydet = () => { try { localStorage.setItem(AYAR_ANAHTARI, JSON.stringify(ayar)); } catch { /* önemsiz */ } };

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

// Saf hesap: [0, bitis] aralığındaki her mum için VWAP değeri ve dönemin ilk mumu mu bilgisi.
function vwapHesapla(mumlar, bitis, capa) {
  const anahtar = DONEM[capa];
  const sonuc = [];
  let pv = 0, v = 0, onceki = null;
  for (let j = 0; j <= bitis; j++) {
    const m = mumlar[j];
    const k = anahtar(m[0]);
    const yeniDonem = k !== onceki;
    if (yeniDonem) { pv = 0; v = 0; onceki = k; }
    pv += ((m[2] + m[3] + m[4]) / 3) * m[5];
    v += m[5];
    sonuc.push({ deger: v > 0 ? pv / v : (m[2] + m[3] + m[4]) / 3, yeniDonem, pv, v });
  }
  return sonuc;
}

const vwapSerisi = grafik.addSeries(LWC.LineSeries, {
  color: "#2962ff", lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
  crosshairMarkerVisible: false, title: "VWAP",
});
let vwapSon = null; // son açılmış mumdaki birikim, yeni mumda baştan hesaplamamak için

// Dönem değişen mumda çizgiye boşluk bırakmak için o noktanın rengi saydam: böylece önceki
// dönemden yenisine dikey bir sıçrama çizilmez (TradingView'de de dönemler arası çizgi kopuktur).
const vwapNoktasi = (m, s) => ({ time: m[0], value: s.deger, ...(s.yeniDonem ? { color: "transparent" } : {}) });

function vwapKur() {
  $("#vwap-ac").checked = ayar.vwap;
  $("#vwap-capa").value = ayar.capa?.[durum.zd] || varsayilanCapa(durum.zd);
  vwapSerisi.applyOptions({ visible: ayar.vwap });
  const liste = vwapHesapla(durum.mumlar, durum.i, $("#vwap-capa").value);
  vwapSerisi.setData(liste.map((s, j) => vwapNoktasi(durum.mumlar[j], s)));
  vwapSon = liste[liste.length - 1];
}

function vwapIlerle() {
  const m = durum.mumlar[durum.i];
  const anahtar = DONEM[$("#vwap-capa").value];
  const yeniDonem = anahtar(m[0]) !== anahtar(durum.mumlar[durum.i - 1][0]);
  const pv = (yeniDonem ? 0 : vwapSon.pv) + ((m[2] + m[3] + m[4]) / 3) * m[5];
  const v = (yeniDonem ? 0 : vwapSon.v) + m[5];
  vwapSon = { deger: v > 0 ? pv / v : (m[2] + m[3] + m[4]) / 3, yeniDonem, pv, v };
  vwapSerisi.update(vwapNoktasi(m, vwapSon));
}

dinleyiciler.kurulum.push(vwapKur);
dinleyiciler.mum.push(vwapIlerle);

$("#vwap-ac").addEventListener("change", (e) => {
  ayar.vwap = e.target.checked;
  ayarKaydet();
  vwapSerisi.applyOptions({ visible: ayar.vwap });
});
$("#vwap-capa").addEventListener("change", (e) => {
  ayar.capa = { ...ayar.capa, [durum.zd]: e.target.value };
  ayarKaydet();
  vwapKur();
});

// ─── Başlat ──────────────────────────────────────────────────────────────────
temaUygula();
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
