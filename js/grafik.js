"use strict";

// Grafik: grafik kütüphanesinin kurulumu, tema, mumları gösterme ve "pencere" (grafiğe verilen dilim).
// gorunum-cekirdek.js'ten sonra yüklenir. Sayfanın ortak durumu (durum) da buradadır, çünkü pencere onun
// alanlarıyla (ofset, bitis, i) çalışır; replay'in kendisi (başlatma, oynatma, üst çubuk) js/replay.js'te.
//
// Veri veri/<PARITE>_<ZD>.js dosyalarından gelir (veri_hazirla.py üretir). İki hâl var:
//  - Replay kapalı: bütün veri açık (durum.i = son mum), normal bir grafik gibi kaydırılır.
//  - Replay açık: yalnızca açılmış mumlar grafiğe verilebilir. durum.i'den sonraki mumlar bellekte
//    durur ama grafiğe hiç gönderilmez; sağa kaydırarak ya da yakınlaştırarak görülemez.
// Hız için grafiğe hiçbir zaman bütün dizi verilmez, ekranın çevresindeki bir "pencere" verilir;
// kaydırdıkça pencere kendiliğinden kayar (aşağıda "Pencere").
//
// KURAL: dizi indeksi ↔ grafik (mantıksal) indeksi çevirisi YALNIZCA bu dosyadadır.

const LWC = LightweightCharts;
// Mum süresi, saniye; üst çubuktaki sıra da budur. Veri dosyası yalnız 3m, 5m, 15m, 1h, 4h, 1D için var; öbürleri
// ZD_KAYNAK'taki dilimden birleştirilir (js/hesap/zd-birlestir.js, js/replay.js veriYukle; Tur 27).
// 3m ve 5m (Tur 47) yalnız son 2 yılı tutar (veri_hazirla.py KISA_GUN); daha eski bir anda geçilirse verinin başına düşülür.
const ZD = { "3m": 180, "5m": 300, "15m": 900, "30m": 1800, "1h": 3600, "90m": 5400, "2h": 7200, "4h": 14400, "6h": 21600, "12h": 43200, "1D": 86400, "1W": 604800 };
const ZD_KAYNAK = { "30m": "15m", "90m": "15m", "2h": "1h", "6h": "1h", "12h": "4h", "1W": "1D" };

const durum = {
  parite: "BTCUSDT",
  zd: "4h",
  mumlar: null, // seçili parite/zaman diliminin bütün mumları: [zaman, a, y, d, k, hacim]
  i: -1,        // açılmış son mumun indeksi (replay kapalıyken verinin son mumu)
  ofset: 0,     // grafiğe verilen ilk mumun dizi indeksi (bkz. "Pencere")
  bitis: -1,    // grafiğe verilen son mumun dizi indeksi; hiçbir zaman i'yi geçmez
  replay: false, // replay açık mı
  ani: null,     // ulaşılmış replay anı, açılmış son mumun kapanışından ilerideyse (Tur 49; js/replay.js replayAni)
  olusan: null,  // o ana kadar oluşmuş yarım mum (yalnız çizilir; mumlar[i + 1]'in açılışında durur)
  secim: false,  // "Replay"e basıldı, başlangıç mumu seçiliyor
  zamanlayici: null,
};

// ─── Renkler ─────────────────────────────────────────────────────────────────
// Bütün renkler css/masa.css'teki --m-… değişkenlerinden okunur (Masa tasarımı); grafik kütüphanesi ve canvas CSS
// değişkenini anlamadığı için değer tema başına bir kez okunup saklanır, tema değişince yeniden okunur.
//   masaRengi("cizim") / masaRengi("var(--m-cizim)") → "#9fb3cc" (o anki temada)
//   temaRengi(v)   v "var(--m-…)" ise o anki temadaki değeri, değilse v'nin kendisi (çizimlerin varsayılan stili
//                  böyle yazılır: kullanıcının kaydettiği "#rrggbb" renkleri olduğu gibi kalır)
const masaRenkBellek = { tema: null, d: new Map() };
const etkinTema = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
function masaRengi(ad) {
  const tema = etkinTema();
  if (masaRenkBellek.tema !== tema) { masaRenkBellek.tema = tema; masaRenkBellek.d.clear(); }
  const anahtar = String(ad).trim().replace(/^var\(\s*/, "").replace(/\s*\)$/, "").replace(/^--m-/, "");
  let v = masaRenkBellek.d.get(anahtar);
  if (v == null) {
    v = getComputedStyle(document.documentElement).getPropertyValue("--m-" + anahtar).trim();
    masaRenkBellek.d.set(anahtar, v);
  }
  return v;
}
const temaRengi = (v) => (typeof v === "string" && v.startsWith("var(--m-") ? masaRengi(v) : v);
// "#rrggbb" + saydamlık → "rgba(…)"
function masaRgba(hex, a) {
  const h = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim())?.[1];
  if (!h) return hex;
  const n = parseInt(h, 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
// Grafiğin renkleri (tema başına bir kez kurulur). zemin, yazi (eksen yazısı: ikincil yazı rengi), izgara, cizgi,
// arti (fare artısı), etiket (artının eksendeki etiketi), yukari/asagi (mumlar), hacimY/hacimA (hacim çubukları:
// mumun renginin soluğu; iki temada da okunur ama mumların önüne geçmez), vurgu, kazanc, zarar, uyari, panel.
// Kullanıcının grafik özelleştirmesi (Tur 18, js/grafik-ayar.js) tema başına ayar.grafikRenk[tema] içinde durur:
// { zemin, izgara, yukari, asagi: "#rrggbb", izgaraGizli: true }. Verilen alan Masa renginin yerine geçer.
let renkBellek = null;
// Eski görünüm penceresi bu okuyucuyu kullanır.
const grafikRenkOzel = (tema = etkinTema()) => gorunumCekirdek.eskiRenkleriOku(tema);
function renkler() {
  if (renkBellek?.tema === etkinTema()) return renkBellek;
  const tema = etkinTema(), kayit = gorunumCekirdek.etkinKayit(), eski = gorunumCekirdek.eskiRenkler(tema), ozel = { ...eski, ...kayit[tema] };
  const hacimOpaklik = (kayit.ortak.hacimOpaklik ?? 35) / 100;
  const m = masaRengi;
  const yukari = ozel.yukari || m("mum-yukari"), asagi = ozel.asagi || m("mum-asagi");
  renkBellek = {
    tema, zemin: ozel.zemin || m("zemin"), panel: m("panel"), yazi: m("yazi2"), anaYazi: m("yazi"),
    izgara: ozel.izgaraGizli ? "rgba(0,0,0,0)" : (ozel.izgara || m("izgara")), cizgi: m("cizgi"),
    arti: masaRgba(m("yazi2"), 0.6), etiket: m("cizgi"), vurgu: m("vurgu"), kazanc: m("kazanc"), zarar: m("zarar"), uyari: m("uyari"),
    yukari, asagi, hacimY: masaRgba(yukari, hacimOpaklik), hacimA: masaRgba(asagi, hacimOpaklik),
  };
  return renkBellek;
}
// Renkli zeminin (eksen etiketi, hap) üstündeki yazı: açık zeminde Masa'nın koyu laciverti, koyu zeminde beyaz.
function zemineYazi(zemin) {
  const h = /^#?([0-9a-f]{6})$/i.exec(String(zemin).trim())?.[1];
  if (!h) return "#ffffff";
  const s = parseInt(h, 16), parlaklik = (0.299 * (s >> 16) + 0.587 * ((s >> 8) & 255) + 0.114 * (s & 255)) / 255;
  return parlaklik > 0.6 ? "#1f1f1f" : "#ffffff";
}
const YAZI_TIPI = getComputedStyle(document.documentElement).getPropertyValue("--m-yazi-tipi").trim() ||
  '"Segoe UI", system-ui, sans-serif';

// Fiyatlar Türkçe biçimde, eksen dahil: 46.615,99. (Sayı girişi ortak.js sayiOku'dadır; o değişmez.)
// Fiyat biçimi paritenin ondalığına göre (Tur 29: EURUSD 5 basamak, kriptolar 2). Seri seçeneklerindeki adım
// (minMove) da ona uyar: yoksa EURUSD'nin fiyat ekseni 0,01'lik adımlarla iki üç çizgiye düşerdi.
const FIYAT_BICIMLERI = new Map();
function fiyatBicimi(p = durum.parite) {
  const n = pariteOndalik(p);
  if (!FIYAT_BICIMLERI.has(n)) FIYAT_BICIMLERI.set(n, new Intl.NumberFormat("tr-TR", { minimumFractionDigits: n, maximumFractionDigits: n }));
  return FIYAT_BICIMLERI.get(n);
}
const fiyatBicimle = (p) => fiyatBicimi().format(p);
const fiyatAdimi = (p = durum.parite) => 10 ** -pariteOndalik(p);
const fiyatSecenegi = () => ({ type: "custom", formatter: fiyatBicimle, minMove: fiyatAdimi() });

const grafik = LWC.createChart($("#grafik"), {
  autoSize: true,
  localization: { locale: "tr-TR", dateFormat: "dd.MM.yyyy", priceFormatter: fiyatBicimle },
  crosshair: { mode: LWC.CrosshairMode.Normal },
  rightPriceScale: { borderVisible: false },
  timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 15 },
});
const mumSerisi = grafik.addSeries(LWC.CandlestickSeries, {
  borderVisible: false, priceFormat: fiyatSecenegi(),
});
// Üst pay: ölçeğe katılan seviyeler (açık işlemin hedefi) ekranın kenarına yapışmasın. Bilgi satırı ve çizim
// ayarları artık grafiğin dışında (ikinci satır), pay yalnızca hava için.
mumSerisi.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.2 } });
const hacimSerisi = grafik.addSeries(LWC.HistogramSeries, {
  priceScaleId: "hacim", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false,
});
hacimSerisi.priceScale().applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });

let grafikGorunum = { tur: "mum", sagBosluk: 15, hacim: true };

const grafikSaydam = "rgba(0,0,0,0)";
let grafikGoruntuSerisi = null, grafikFiligran = null, grafikSonFiyat = null;
let grafikGoruntuTipi = "mum", grafikVeriStili = "", grafikSonFiyatImzasi = "";
let grafikHeikinKaynak = null, grafikHeikinAcilislar = [];
let grafikImlecNoktasi = null;

function grafikCizgiTipi(tip) {
  return {
    duz: LWC.LineStyle.Solid, kesik: LWC.LineStyle.Dashed,
    nokta: LWC.LineStyle.Dotted, uzunKesik: LWC.LineStyle.LargeDashed,
  }[tip];
}

function grafikFiligranYaz() {
  const o = grafikGorunum;
  if (!grafikFiligran && o.filigran === "kapali") return;
  const metin = o.filigran === "ozel" ? o.filigranYazi : durum.parite + " · " + durum.zd;
  const secenek = {
    visible: o.filigran !== "kapali", lines: [{
      text: metin, color: masaRgba(o.filigranRenk, o.filigranOpaklik / 100),
      fontSize: o.filigranBoyut, fontFamily: YAZI_TIPI,
    }],
  };
  if (grafikFiligran) grafikFiligran.applyOptions(secenek);
  else grafikFiligran = LWC.createTextWatermark(grafik.panes()[0], secenek);
}
olay.dinle("kurulum", grafikFiligranYaz, "grafik");

function grafikGoruntuKur(o, r) {
  if (grafikGoruntuTipi !== o.tur) {
    if (grafikGoruntuSerisi) grafik.removeSeries(grafikGoruntuSerisi);
    grafikGoruntuTipi = o.tur;
    grafikGoruntuSerisi = null;
    grafikHeikinKaynak = null;
    grafikHeikinAcilislar = [];
    const tur = {
      bos: LWC.CandlestickSeries, bar: LWC.BarSeries, cizgi: LWC.LineSeries,
      alan: LWC.AreaSeries, taban: LWC.BaselineSeries, heikin: LWC.CandlestickSeries,
      isaretli: LWC.LineSeries, basamak: LWC.LineSeries, sutun: LWC.HistogramSeries,
      yuksekDusuk: LWC.CandlestickSeries,
    }[o.tur];
    if (tur) grafikGoruntuSerisi = grafik.addSeries(tur, {
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      autoscaleInfoProvider: () => null, baseLineVisible: false,
    });
  }
  const mum = {
    upColor: o.govde ? o.govdeY : grafikSaydam, downColor: o.govde ? o.govdeA : grafikSaydam,
    borderUpColor: o.kenarY, borderDownColor: o.kenarA, borderVisible: o.kenar,
    wickUpColor: o.fitilY, wickDownColor: o.fitilA, wickVisible: o.fitil,
  };
  const normal = o.tur === "mum";
  mumSerisi.applyOptions({
    ...mum,
    upColor: normal ? mum.upColor : grafikSaydam, downColor: normal ? mum.downColor : grafikSaydam,
    borderVisible: normal && o.kenar, wickVisible: normal && o.fitil,
    priceLineVisible: normal && o.govde && o.govdeOpaklik === 100 && o.sonCizgi,
    lastValueVisible: normal && o.govde && o.govdeOpaklik === 100 && o.sonEtiket,
    priceLineStyle: grafikCizgiTipi(o.sonTip),
  });
  if (!grafikGoruntuSerisi) return;
  const c = o.cizgiRenk;
  const secenek = {
    bos: mum, heikin: mum,
    bar: { upColor: mum.upColor, downColor: mum.downColor },
    cizgi: { color: c, lineWidth: o.cizgiKalinlik },
    isaretli: { color: c, lineWidth: o.cizgiKalinlik, pointMarkersVisible: true, pointMarkersRadius: 2 },
    basamak: { color: c, lineWidth: o.cizgiKalinlik, lineType: LWC.LineType.WithSteps },
    sutun: { color: c },
    yuksekDusuk: { upColor: c, downColor: c, wickUpColor: c, wickDownColor: c, borderVisible: false, wickVisible: true },
    alan: { lineColor: c, lineWidth: o.cizgiKalinlik, topColor: masaRgba(c, 0.28), bottomColor: masaRgba(c, 0.02) },
    taban: {
      lineWidth: o.cizgiKalinlik, topLineColor: c, bottomLineColor: r.asagi,
      topFillColor1: masaRgba(c, 0.3), topFillColor2: masaRgba(c, 0.02),
      bottomFillColor1: masaRgba(r.asagi, 0.02), bottomFillColor2: masaRgba(r.asagi, 0.3),
    },
  };
  grafikGoruntuSerisi.applyOptions(secenek[o.tur]);
}

function grafikImleciKur(o, arti) {
  const alan = $("#grafik");
  const nokta = o.imlec === "nokta";
  if (nokta && !grafikImlecNoktasi) {
    grafikImlecNoktasi = document.createElement("span");
    grafikImlecNoktasi.className = "ga-imlec-nokta";
    grafikImlecNoktasi.setAttribute("aria-hidden", "true");
    grafikImlecNoktasi.hidden = true;
    alan.append(grafikImlecNoktasi);
    grafik.subscribeCrosshairMove(guvenli("grafik", ({ point, paneIndex }) => {
      if (grafikGorunum.imlec !== "nokta") return;
      const goster = !!point && (paneIndex === undefined || paneIndex === 0);
      if (grafikImlecNoktasi.hidden === goster) grafikImlecNoktasi.hidden = !goster;
      if (goster) {
        const konum = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`;
        if (grafikImlecNoktasi.style.transform !== konum) grafikImlecNoktasi.style.transform = konum;
      }
    }));
  }
  if (grafikImlecNoktasi) {
    if (!nokta) grafikImlecNoktasi.hidden = true;
    else grafikImlecNoktasi.style.backgroundColor = arti.color;
  }
  if (alan.dataset.gaImlec !== o.imlec) alan.dataset.gaImlec = o.imlec;
  return {
    vertLine: { ...arti, visible: o.imlec === "arti" || o.imlec === "dikey", labelVisible: o.imlec !== "ok" },
    horzLine: { ...arti, visible: o.imlec === "arti", labelVisible: o.imlec === "arti" || nokta },
  };
}

function temaUygula() {
  const kayit = gorunumCekirdek.etkinKayit();
  gorunumCekirdek.kokUygula(kayit, masaRenkBellek, zemineYazi);
  renkBellek = null;
  const r = renkler(), tema = etkinTema(), renk = kayit[tema], eski = gorunumCekirdek.eskiRenkler(tema);
  const oncekiSag = grafikGorunum.sagBosluk;
  const izgara = eski.izgara || masaRengi("izgara");
  const o = grafikGorunum = {
    ...gorunumCekirdek.varsayilan, ...kayit.ortak, ...renk, tema: kayit.tema || "sistem",
    govdeOpaklik: kayit.ortak.govdeOpaklik ?? 100, imlec: kayit.ortak.imlec ?? "arti",
    kenar: kayit.ortak.kenar ?? kayit.ortak.tur === "bos",
    zeminAlt: renk.zeminAlt || (tema === "dark" ? "#1c2534" : "#e8edf5"),
    kenarY: renk.kenarY || r.yukari, kenarA: renk.kenarA || r.asagi,
    fitilY: renk.fitilY || r.yukari, fitilA: renk.fitilA || r.asagi,
    cizgiRenk: renk.cizgiRenk || r.vurgu, eksenRenk: renk.eksenRenk || (renk.zemin || renk.panel ? gorunumCekirdek.kontrastliYazi(r.zemin, r.yazi, 4.5) : r.yazi),
    dikey: renk.dikey ?? !eski.izgaraGizli, yatay: renk.yatay ?? !eski.izgaraGizli,
    dikeyRenk: renk.dikeyRenk || izgara, yatayRenk: renk.yatayRenk || izgara,
    artiRenk: renk.artiRenk || r.yazi, filigranRenk: renk.filigranRenk || r.yazi,
  };
  o.govdeY = o.govdeOpaklik === 100 ? r.yukari : masaRgba(r.yukari, o.govdeOpaklik / 100);
  o.govdeA = o.govdeOpaklik === 100 ? r.asagi : masaRgba(r.asagi, o.govdeOpaklik / 100);
  // Yüzde ölçeği her seriyi ilk görünür kapanışına göre çevirir. Yalnız HA'nın kapanışı farklıdır.
  if (o.tur === "heikin" && o.olcek === "yuzde") o.olcek = "normal";
  const izgaraCizgisi = (yon) => {
    const opaklik = o[yon + "Opaklik"], renk = o[yon + "Renk"];
    return {
      visible: o[yon], color: !o[yon] ? grafikSaydam : opaklik === 100 ? renk : masaRgba(renk, opaklik / 100),
      style: grafikCizgiTipi(o[yon + "Tip"]),
    };
  };
  const arti = {
    color: masaRgba(o.artiRenk, o.artiOpaklik / 100), style: grafikCizgiTipi(o.artiTip),
    width: o.artiBoyut, labelBackgroundColor: r.etiket,
  };
  const { ColorType, PriceScaleMode } = LWC;
  const olcek = { normal: PriceScaleMode.Normal, log: PriceScaleMode.Logarithmic, yuzde: PriceScaleMode.Percentage };
  const aralik = gorunenDizi();
  kilitli(() => {
    grafik.applyOptions({
      layout: {
        background: o.gecis
          ? { type: ColorType.VerticalGradient, topColor: r.zemin, bottomColor: o.zeminAlt }
          : { type: ColorType.Solid, color: r.zemin },
        textColor: o.eksenRenk, fontSize: o.eksenBoyut, fontFamily: YAZI_TIPI, attributionLogo: false,
      },
      grid: { vertLines: izgaraCizgisi("dikey"), horzLines: izgaraCizgisi("yatay") },
      rightPriceScale: {
        borderColor: r.cizgi, mode: olcek[o.olcek],
        scaleMargins: { top: o.ustBosluk / 100, bottom: o.altBosluk / 100 },
      },
      timeScale: { borderColor: r.cizgi, ...(oncekiSag !== o.sagBosluk ? { rightOffset: o.sagBosluk } : {}) },
      crosshair: grafikImleciKur(o, arti),
    });
    hacimSerisi.applyOptions({ visible: o.hacim });
    grafikGoruntuKur(o, r);
    const stil = JSON.stringify([
      o.tur, o.oncekiKapanis, o.hacim, o.hacimOpaklik, r.yukari, r.asagi,
      o.tur === "bar" || o.tur === "bos" || o.oncekiKapanis ? o.govde : null,
      o.tur === "bar" || o.tur === "bos" || o.oncekiKapanis ? o.govdeOpaklik : null,
      o.oncekiKapanis || o.tur === "bos" ? [o.fitilY, o.fitilA, o.kenarY, o.kenarA] : [],
    ]);
    if (stil !== grafikVeriStili) {
      grafikVeriStili = stil;
      if (durum.mumlar) goster();
    }
    if (aralik && oncekiSag !== o.sagBosluk) {
      const fark = durum.bitis === durum.i && aralik.to >= durum.i - 1 ? o.sagBosluk - oncekiSag : 0;
      diziyiGoster(aralik.from + fark, aralik.to + fark);
    }
    grafikSonFiyatiYaz();
    grafikFiligranYaz();
  });
  olay.yay("tema", r);
  olay.yay("gorunumUygulandi", o);
}
dinle(window.matchMedia("(prefers-color-scheme: dark)"), "change", () => {
  temaUygula();
  olay.yay("gorunumTema");
}, "grafik");

const mumNoktasi = (m) => ({ time: m[0], open: m[1], high: m[2], low: m[3], close: m[4] });

function grafikMumYukari(m, onceki) {
  return m[4] >= (grafikGorunum.oncekiKapanis && onceki ? onceki[4] : m[1]);
}

function grafikMumRenkli(m, onceki, iciBos = false) {
  const o = grafikGorunum, yukari = grafikMumYukari(m, onceki);
  return {
    ...mumNoktasi(m),
    color: o.govde && !(iciBos && m[4] >= m[1]) ? (yukari ? o.govdeY : o.govdeA) : grafikSaydam,
    borderColor: yukari ? o.kenarY : o.kenarA, wickColor: yukari ? o.fitilY : o.fitilA,
  };
}

function grafikGercekNokta(m, j) {
  return grafikGorunum.oncekiKapanis && grafikGoruntuTipi === "mum"
    ? grafikMumRenkli(m, durum.mumlar[j - 1]) : mumNoktasi(m);
}

function hacimNoktasi(m, r = renkler(), j) {
  return { time: m[0], value: m[5], color: grafikMumYukari(m, durum.mumlar?.[j - 1]) ? r.hacimY : r.hacimA };
}

// Canlı birleştirme diziyi kopyalasa da değişmeyen önekin HA açılışları geçerlidir.
function grafikMumDizisiYaz(dizi, ilkDegisen) {
  if (grafikHeikinKaynak && grafikHeikinKaynak === durum.mumlar) {
    grafikHeikinAcilislar.length = Math.min(grafikHeikinAcilislar.length, ilkDegisen);
    grafikHeikinKaynak = dizi;
  }
  durum.mumlar = dizi;
}

// Oluşan mumun açılışı önceki kesin mumdan gelir; önbellek oluşan fiyatları kullanmaz.
function grafikHeikinNokta(m, j) {
  if (grafikHeikinKaynak !== durum.mumlar) {
    grafikHeikinKaynak = durum.mumlar;
    grafikHeikinAcilislar = [];
  }
  if (j === 0 && m === durum.olusan) return gorunumCekirdek.heikinAshi(m);
  const acilislar = grafikHeikinAcilislar;
  if (!acilislar.length) {
    const ilk = j === 0 ? m : durum.mumlar[0];
    acilislar.push((ilk[1] + ilk[4]) / 2);
  }
  while (acilislar.length <= j) {
    const k = acilislar.length - 1, onceki = durum.mumlar[k];
    acilislar.push((acilislar[k] + (onceki[1] + onceki[2] + onceki[3] + onceki[4]) / 4) / 2);
  }
  return gorunumCekirdek.heikinAshi(m, acilislar[j]);
}

function grafikGoruntuNokta(m, j) {
  if (grafikGoruntuTipi === "bos") return grafikMumRenkli(m, durum.mumlar[j - 1], true);
  if (grafikGoruntuTipi === "bar") {
    const o = grafikGorunum;
    return { ...mumNoktasi(m), color: o.govde ? (grafikMumYukari(m, durum.mumlar[j - 1]) ? o.govdeY : o.govdeA) : grafikSaydam };
  }
  if (grafikGoruntuTipi === "heikin") {
    const ha = grafikHeikinNokta(m, j);
    return grafikGorunum.oncekiKapanis && j > 0
      ? grafikMumRenkli(ha, grafikHeikinNokta(durum.mumlar[j - 1], j - 1))
      : mumNoktasi(ha);
  }
  // Kapanıştaki tek pikselin iki tarafına yüksek-düşük fitili çizilir.
  if (grafikGoruntuTipi === "yuksekDusuk") return { ...mumNoktasi(m), open: m[4] };
  return { time: m[0], value: m[4] };
}

function grafikSonFiyatiYaz(r = renkler()) {
  const o = grafikGorunum;
  const son = (durum.bitis === durum.i && durum.olusan) || durum.mumlar?.[Math.min(durum.i, durum.bitis)];
  if ((o.tur === "mum" && o.govde && o.govdeOpaklik === 100) || (!o.sonCizgi && !o.sonEtiket) || !son) {
    if (grafikSonFiyat) mumSerisi.removePriceLine(grafikSonFiyat);
    grafikSonFiyat = null;
    grafikSonFiyatImzasi = "";
    return;
  }
  const color = grafikMumYukari(son, durum.mumlar[durum.bitis - (son === durum.olusan ? 0 : 1)]) ? r.yukari : r.asagi;
  const imza = [son[4], color, o.sonTip, o.sonCizgi, o.sonEtiket].join("|");
  if (imza === grafikSonFiyatImzasi) return;
  grafikSonFiyatImzasi = imza;
  const secenek = {
    price: son[4], color, lineStyle: grafikCizgiTipi(o.sonTip),
    lineVisible: o.sonCizgi, axisLabelVisible: o.sonEtiket,
  };
  if (grafikSonFiyat) grafikSonFiyat.applyOptions(secenek);
  else grafikSonFiyat = mumSerisi.createPriceLine(secenek);
}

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
  requestAnimationFrame(pencereBekleyenBitti);
}
const pencereBekleyenBitti = guvenli("grafik", () => { pencereDurumu.bekleyen = false; pencereyiDenetle(); });
// Dizi indeksi (kesirli olabilir) → grafikteki x (piksel). Tam indeks o mumun ORTASIDIR. Kütüphane yalnızca tam
// indeksi çevirir (kesirli indekste 0 döndürür); kesirli indeks iki komşu mumun ortası arasında doğrusal bulunur.
// İnce dilimde çizilip kaba dilimde bakılan çizimin noktası mumun içine düşer (ör. 15m'de çizilen kutu 4h'te):
// zamanın düştüğü mumun ortasından sonraki mumun ortasına doğru, mum içindeki oran kadar ilerler.
function diziX(j) {
  const olcek = grafik.timeScale(), l = dizidenMantiksal(j);
  if (Number.isInteger(l)) return olcek.logicalToCoordinate(l);
  if (!Number.isFinite(l)) return null;
  const a = Math.floor(l), xa = olcek.logicalToCoordinate(a), xb = olcek.logicalToCoordinate(a + 1);
  return xa == null || xb == null ? null : xa + (xb - xa) * (l - a);
}
// x (piksel) → dizi indeksi. Hep TAM indeks döner: x'in üstünde durduğu mum (mumun sol kenarından sağ kenarına
// kadar aynı indeks). Tıklamalar bu yüzden muma yapışır; diziX(xtenDizi(x)) o mumun ortasıdır.
function xtenDizi(x) {
  const l = grafik.timeScale().coordinateToLogical(x);
  return l == null ? null : mantiksaldanDiziye(l);
}

// Penceredeki mumları grafiğe (yeniden) verir.
function goster() {
  const dilim = durum.mumlar.slice(durum.ofset, Math.min(durum.i, durum.bitis) + 1), r = renkler();
  if (durum.olusan && durum.bitis === durum.i) dilim.push(durum.olusan);
  const indeks = (k) => durum.ofset + k;
  mumSerisi.setData(dilim.map((m, k) => grafikGercekNokta(m, indeks(k))));
  hacimSerisi.setData(grafikGorunum.hacim ? dilim.map((m, k) => hacimNoktasi(m, r, indeks(k))) : []);
  if (grafikGoruntuSerisi) {
    if (grafikGoruntuTipi === "taban" && dilim.length) {
      const ilk = durum.i >= 0 ? durum.mumlar[0] : dilim[0];
      grafikGoruntuSerisi.applyOptions({ baseValue: { type: "price", price: ilk[1] } });
    }
    grafikGoruntuSerisi.setData(dilim.map((m, k) => grafikGoruntuNokta(m, indeks(k))));
  }
  grafikSonFiyatiYaz(r);
}

// Replay'de açılan yeni mumu (durum.i) grafiğe ekler; pencere son açık mumda bitiyorsa. (Kullanıcı çok
// geriye kaydırıp pencere oradayken mum grafiğe verilmez; sağa dönünce pencere kendiliğinden buraya uzar.)
function yeniMumuGoster() {
  durum.olusan = null; // açılan mum aynı zamanlı yarım mumun yerine geçer
  if (durum.bitis !== durum.i - 1) return;
  const m = durum.mumlar[durum.i];
  durum.bitis = durum.i;
  grafikSonNoktayiYaz(m);
}

// Canlı mod (js/replay.js): açılmış son mumun (durum.i) değerleri değişti (henüz kapanmamış mum ya da kapanınca kesin
// değeri). Pencere son açık mumda bitiyorsa grafikteki son mum yerinde güncellenir (aynı zamanlı update yeni mum eklemez).
function sonMumuYenile() {
  if (durum.bitis !== durum.i) return;
  const m = durum.mumlar[durum.i];
  grafikSonNoktayiYaz(m);
}

function grafikSonNoktayiYaz(m) {
  const r = renkler();
  mumSerisi.update(grafikGercekNokta(m, durum.i));
  if (grafikGorunum.hacim) hacimSerisi.update(hacimNoktasi(m, r, durum.i));
  if (grafikGoruntuSerisi) grafikGoruntuSerisi.update(grafikGoruntuNokta(m, durum.i));
  grafikSonFiyatiYaz(r);
}

// yeniMumuGoster'in tersi (replay'de bir mum geri, js/replay.js geri()): açılmış son mum (durum.i) kapanır. Pencere
// son açık mumda bitiyorsa mum grafikten de çıkar; pencere başka yerdeyse (çok geriye kaydırılmış) grafiğe dokunulmaz,
// bitis zaten yeni i'den küçük ya da eşittir.
function sonMumuGeriAl() {
  const sonda = durum.bitis === durum.i, adet = durum.olusan ? 2 : 1;
  durum.olusan = null;
  durum.i--;
  grafikHeikinAcilislar.length = Math.min(grafikHeikinAcilislar.length, Math.max(0, durum.i + 1));
  if (!sonda) return;
  durum.bitis = durum.i;
  if (durum.bitis > durum.ofset) {
    mumSerisi.pop(adet);
    if (grafikGorunum.hacim) hacimSerisi.pop(adet);
    grafikGoruntuSerisi?.pop(adet);
    grafikSonFiyatiYaz();
  } else {
    pencereKur(durum.i - 1, durum.i); // pencere tek muma inmesin (pencere binlerce mumdur; olmamalı)
  }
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
    olay.yay("pencere");
    // Sürükleme sürmüyorsa görünüm her durumda açıkça eski dizi aralığına geri konur. Yalnız sağ uç değişince
    // yapılıyordu ("sol uç değişince kütüphane görünümü kendisi korur" varsayımıyla); tekerlekle yakınlaştırırken bu
    // tutmadı: canlı modda geriye kaydırılmış grafikte uzaklaştırınca görünüm binlerce mum öteye sıçrıyordu.
    // Sürükleme sürerken yalnız sol uç değişir ve kütüphane sürüklemeyi kendi tuttuğu yerden sürdürür (dokunulmaz).
    if (once && (sagDegisti || !pencereDurumu.basili)) diziyiGoster(once.from, once.to);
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
// Denetim görünüm olayının içinde değil, hemen ardından (mikro görev) yapılır: kütüphane tekerlekle yakınlaştırmayı iki
// adımda yapar (önce ölçek, sonra farenin altındaki mumu yerinde tutan kaydırma); olayın içinde pencere değişirse ikinci
// adım boşa gider ve görünüm sağ uca göre yakınlaşmış olarak kayardı. Bir karedeki olaylar tek denetime iner.
let pencereDenetimSirada = false;
grafik.timeScale().subscribeVisibleLogicalRangeChange(() => {
  if (pencereDenetimSirada) return;
  pencereDenetimSirada = true;
  queueMicrotask(guvenli("grafik", () => { pencereDenetimSirada = false; pencereyiDenetle(); }));
});

// Pencerenin dışına düşebilecek bir yeri göstermek (Git, son muma dönüş, yeni pozisyon kutusu): pencere
// oraya yetmiyorsa önce oraya kurulur. (diziyiGoster'e doğrudan pencerenin dışı verilmez: kütüphane hiç mum
// görünmeyecek kadar kaydırmaya izin vermez, isteği kırpar ve görünüm eski pencerenin kenarında kalırdı.)
function gorunumuKur(a, b) {
  const alt = PAY_ALT(Math.max(1, b - a));
  const yetiyor = (a - durum.ofset >= alt || durum.ofset === 0) && (durum.bitis - b >= alt || durum.bitis === durum.i);
  kilitli(() => {
    if (!yetiyor) {
      pencereKur(a, b);
      olay.yay("pencere");
    }
    diziyiGoster(a, b);
  });
}

const pencereBirak = () => {
  if (!pencereDurumu.basili) return;
  pencereDurumu.basili = false;
  // Kütüphanenin kendi bırakma işlemi (sürüklemenin bitişi) önce çalışsın.
  setTimeout(guvenli("grafik", pencereyiDenetle));
};
dinle("#grafik", "pointerdown", () => { pencereDurumu.basili = true; }, "grafik", true);
dinle(window, "pointerup", pencereBirak, "grafik", true);
dinle(window, "pointercancel", pencereBirak, "grafik", true);
dinle(window, "blur", pencereBirak, "grafik");

// Grafik ilk kez boyanana kadar fiyat ekseninin genişliği 0'dır; zaman ekseni o arada bütün genişliği (~56 px fazla)
// kendinin sanır. İlk görünüm o anda kurulursa ekrana sığan mum sayısı ona göre okunur ve yakınlık, verinin grafikten
// önce mi sonra mı geldiğine göre değişirdi (aralıklı: 219 ↔ 209,7 mum). Veri ilk kez verilmeden önce beklenir.
// Görünmeyen sekmede kare gelmeyebilir: en çok yarım saniye.
function grafikYerlesti() {
  if (grafik.priceScale("right").width() > 0) return Promise.resolve();
  return new Promise((coz) => {
    const bitti = setTimeout(coz, 500);
    const bak = () => {
      if (grafik.priceScale("right").width() > 0) { clearTimeout(bitti); coz(); } else requestAnimationFrame(bak);
    };
    requestAnimationFrame(bak);
  });
}

// Ekranda görünen mum sayısı; yakınlaştırma düzeyi korunsun diye (ilk açılışta 165).
function gorunenGenislik() {
  const r = gorunenDizi();
  return r && isFinite(r.to - r.from) && r.to - r.from > 10 ? r.to - r.from : 165;
}
// Son açık mum sağda, önünde ayarlanan boşluk kalacak biçimde görünüm. kur: pencere baştan oraya
// kurulur (genişlik, replay.js yukleVeKonumla'daki nedenle, pencere kurulduktan sonra yeniden okunur);
// kurulmazsa pencere oraya yetmiyorsa taşınır (replay'de geriye bakarken pencere son mumdan uzakta olabilir).
function sagaYasla(kur) {
  let g = gorunenGenislik();
  const sag = grafikGorunum.sagBosluk;
  if (!kur) return gorunumuKur(durum.i + sag - g, durum.i + sag);
  pencereKur(durum.i + sag - g, durum.i + sag);
  g = gorunenGenislik();
  diziyiGoster(durum.i + sag - g, durum.i + sag);
}

modulHazir("grafik");
