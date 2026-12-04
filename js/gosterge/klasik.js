"use strict";

// Klasik göstergeler: SMA, EMA, Bollinger Bantları, Supertrend, RSI, MACD, Stokastik RSI, ATR.
// js/gosterge/cekirdek.js'ten sonra yüklenir. Hepsi aynı kalıptan (klasikGosterge) kurulur: tanımda parametreler,
// çizgiler ve saf bir hesap işlevi vardır; seriler, ayrı bölme, ayar bölümü ve grafikteki satırın özeti kalıptan gelir.
//
// Hesap: yalnızca açılmış mumlardan (0..durum.i), geleceğe bakmadan. Grafiğe pencerenin dilimi (durum.ofset..durum.bitis)
// verilir; hesap dilimin başından ısınma payı kadar önce başlar (KG_ISINMA). SMA ve Bollinger'da bu pay periyottan
// uzun olduğu için değerler bütün diziden yapılan hesapla birebir aynıdır. Üstel ortalamalı olanlarda (EMA, RSI, MACD,
// ATR, Supertrend) başlangıcın etkisi her mumda azalır; en az 300 ve periyodun 10 katı mumluk payla fark fiyatın
// küçük bir kesrinin altına iner (TradingView de grafiğe yüklenen ilk mumdan başlar, aynı yaklaşım).
// Yeni mumda (replay) ve canlı modda son mumda yalnızca son nokta grafikte güncellenir; hesap dilimle aynı yerden başlar,
// yani sonuç baştan hesapla bit bit aynıdır (dilim birkaç bin mum: her adımda birkaç milisaniye).
//
// Ayarlar: ayar.gostergeAyar[kimlik] = { parametre: sayı, … }; açık/kapalı ve gizli durum çekirdektedir.

const KG_BOLME_ORAN = 0.25;

// ─── Saf hesap yardımcıları (NaN: değer yok) ─────────────────────────────────
const kgKapanis = (m, s, bit) => { const a = new Float64Array(bit - s + 1); for (let j = s; j <= bit; j++) a[j - s] = m[j][4]; return a; };

function kgSma(src, n) {
  const out = new Float64Array(src.length).fill(NaN);
  let top = 0, say = 0;
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (!Number.isFinite(v)) { top = 0; say = 0; continue; }
    top += v; say++;
    if (say > n) { top -= src[i - n]; say = n; }
    if (say === n) out[i] = top / n;
  }
  return out;
}

// Üstel ortalama. wilder: RMA (alfa = 1/n; RSI ve ATR'nin ortalaması). İlk değer ilk n geçerli değerin ortalaması.
function kgEma(src, n, wilder = false) {
  const out = new Float64Array(src.length).fill(NaN);
  const a = wilder ? 1 / n : 2 / (n + 1);
  let onceki = NaN, top = 0, say = 0;
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (!Number.isFinite(v)) continue;
    if (Number.isNaN(onceki)) {
      top += v; say++;
      if (say === n) { onceki = top / n; out[i] = onceki; }
      continue;
    }
    onceki = a * v + (1 - a) * onceki;
    out[i] = onceki;
  }
  return out;
}

function kgStdSapma(src, n, ort) {
  const out = new Float64Array(src.length).fill(NaN);
  for (let i = n - 1; i < src.length; i++) {
    if (!Number.isFinite(ort[i])) continue;
    let t = 0;
    for (let k = i - n + 1; k <= i; k++) t += (src[k] - ort[i]) ** 2;
    out[i] = Math.sqrt(t / n);
  }
  return out;
}

function kgRsi(src, n) {
  const kaz = new Float64Array(src.length).fill(NaN), kay = new Float64Array(src.length).fill(NaN);
  for (let i = 1; i < src.length; i++) {
    const d = src[i] - src[i - 1];
    kaz[i] = Math.max(d, 0);
    kay[i] = Math.max(-d, 0);
  }
  const ok = kgEma(kaz, n, true), oy = kgEma(kay, n, true);
  const out = new Float64Array(src.length).fill(NaN);
  for (let i = 0; i < src.length; i++) {
    if (!Number.isFinite(ok[i]) || !Number.isFinite(oy[i])) continue;
    out[i] = oy[i] === 0 ? (ok[i] === 0 ? 50 : 100) : 100 - 100 / (1 + ok[i] / oy[i]);
  }
  return out;
}

function kgAtr(m, s, bit, n) {
  const tr = new Float64Array(bit - s + 1);
  for (let j = s; j <= bit; j++) {
    const y = m[j][2], d = m[j][3], ok = j > 0 ? m[j - 1][4] : NaN;
    tr[j - s] = Number.isFinite(ok) ? Math.max(y - d, Math.abs(y - ok), Math.abs(d - ok)) : y - d;
  }
  return kgEma(tr, n, true);
}

// ─── Göstergelerin hesapları: { çizgi: Float64Array (s..bit) } ──────────────
const KG_HESAP = {
  sma: (m, s, bit, p) => ({ ort: kgSma(kgKapanis(m, s, bit), p.uzunluk) }),
  ema: (m, s, bit, p) => ({ ort: kgEma(kgKapanis(m, s, bit), p.uzunluk) }),
  boll(m, s, bit, p) {
    const k = kgKapanis(m, s, bit), orta = kgSma(k, p.uzunluk), sd = kgStdSapma(k, p.uzunluk, orta);
    const ust = orta.map((v, i) => v + p.carpan * sd[i]), alt = orta.map((v, i) => v - p.carpan * sd[i]);
    return { ust, orta, alt };
  },
  supertrend(m, s, bit, p) {
    const atr = kgAtr(m, s, bit, p.uzunluk), n = bit - s + 1;
    const st = new Float64Array(n).fill(NaN), yonler = new Int8Array(n);
    let ustB = NaN, altB = NaN, yon = 1;
    for (let i = 0; i < n; i++) {
      const c = m[s + i], hl2 = (c[2] + c[3]) / 2, okOnce = i > 0 ? m[s + i - 1][4] : NaN;
      if (!Number.isFinite(atr[i])) continue;
      const tu = hl2 + p.carpan * atr[i], ta = hl2 - p.carpan * atr[i];
      const yeniUst = Number.isNaN(ustB) || tu < ustB || okOnce > ustB ? tu : ustB;
      const yeniAlt = Number.isNaN(altB) || ta > altB || okOnce < altB ? ta : altB;
      if (!Number.isNaN(ustB)) {
        if (yon === 1 && c[4] < yeniAlt) yon = -1;
        else if (yon === -1 && c[4] > yeniUst) yon = 1;
      }
      ustB = yeniUst; altB = yeniAlt;
      st[i] = yon === 1 ? altB : ustB;
      yonler[i] = yon;
    }
    return { st, yon: yonler };
  },
  rsi: (m, s, bit, p) => ({ rsi: kgRsi(kgKapanis(m, s, bit), p.uzunluk) }),
  macd(m, s, bit, p) {
    const k = kgKapanis(m, s, bit), h = kgEma(k, p.hizli), y = kgEma(k, p.yavas);
    const macd = h.map((v, i) => v - y[i]), sinyal = kgEma(macd, p.sinyal);
    return { hist: macd.map((v, i) => v - sinyal[i]), macd, sinyal };
  },
  stochrsi(m, s, bit, p) {
    const rsi = kgRsi(kgKapanis(m, s, bit), p.rsi), n = rsi.length;
    const st = new Float64Array(n).fill(NaN);
    for (let i = p.stok - 1; i < n; i++) {
      let en = Infinity, eb = -Infinity, tamam = true;
      for (let j = i - p.stok + 1; j <= i; j++) { if (!Number.isFinite(rsi[j])) { tamam = false; break; } en = Math.min(en, rsi[j]); eb = Math.max(eb, rsi[j]); }
      if (tamam) st[i] = eb === en ? 50 : ((rsi[i] - en) / (eb - en)) * 100;
    }
    const k = kgSma(st, p.k);
    return { k, d: kgSma(k, p.d) };
  },
  atr: (m, s, bit, p) => ({ atr: kgAtr(m, s, bit, p.uzunluk) }),
};

// ─── Kalıp ───────────────────────────────────────────────────────────────────
// t: { kimlik, ad, kod, tur, sira, bolme (ayrı bölmede mi), parametreler: [{ a, ad, v, min, max, adim }],
//      cizgiler: [{ a, ad, renk (Masa adı), tip: "cizgi" | "histogram", kalinlik, yon (1 | -1: yalnız o yönde görünür) }],
//      seviyeler: [sayı] }
function klasikGosterge(t) {
  const d = { seriler: null, bolme: null };
  const p = () => {
    const kayit = ayar.gostergeAyar?.[t.kimlik] || {}, sonuc = {};
    for (const q of t.parametreler) {
      const v = Number(kayit[q.a]);
      sonuc[q.a] = Number.isFinite(v) && v >= q.min && v <= q.max ? v : q.v;
    }
    return sonuc;
  };
  const isinma = (pp) => Math.max(300, 10 * Math.max(...Object.values(pp)));
  const hesap = (s, bit, pp) => KG_HESAP[t.kimlik](durum.mumlar, s, bit, pp);
  const renk = (c) => masaRengi(c.renk);
  const histRengi = (v) => masaRgba(masaRengi(v >= 0 ? "kazanc" : "zarar"), 0.55);

  function serileriKur() {
    if (d.seriler) return;
    let idx = 0;
    if (t.bolme) {
      grafik.applyOptions({ layout: { panes: { separatorColor: masaRengi("cizgi"), separatorHoverColor: masaRgba(masaRengi("vurgu"), 0.5) } } });
      d.bolme = grafik.addPane(false);
      d.bolme.setStretchFactor(KG_BOLME_ORAN);
      idx = d.bolme.paneIndex();
    }
    d.seriler = t.cizgiler.map((c) => grafik.addSeries(c.tip === "histogram" ? LWC.HistogramSeries : LWC.LineSeries, {
      color: renk(c), lineWidth: c.kalinlik || 1.5, priceLineVisible: false, lastValueVisible: c.tip !== "histogram" && !c.yon,
      crosshairMarkerVisible: false, title: "",
      ...(t.bolme ? { priceScaleId: "right" } : {}),
    }, idx));
    if (t.bolme) d.seriler[0].priceScale().applyOptions({ scaleMargins: { top: 0.12, bottom: 0.08 } });
    for (const sv of t.seviyeler || []) {
      d.seriler.at(-1).createPriceLine({ price: sv, color: masaRgba(masaRengi("yazi2"), 0.6), lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
    }
  }

  function serileriKaldir() {
    if (!d.seriler && !d.bolme) return;
    kilitli(() => {
      for (const s of d.seriler || []) grafik.removeSeries(s);
      d.seriler = null;
      if (d.bolme) {
        const idx = d.bolme.paneIndex();
        if (idx > 0 && idx < grafik.panes().length && grafik.panes()[idx].getSeries().length === 0) grafik.removePane(idx);
        d.bolme = null;
      }
    });
  }

  // c.yon: yalnız o yöndeki (r.yon) parçalar görünür; öbürleri saydam çizilir. Lightweight Charts'ta i → i+1 parçasının
  // rengi BAŞLANGIÇ noktasının (i) rengidir: parça yalnız iki ucu da o yöndeyse görünür, yön dönünce iki bant arasına
  // çapraz çizgi çekilmez. Hesaplanan son nokta (r.yon'un sonu) sonrasına bakılmaz; o noktanın çıkan parçası yoktur.
  const nokta = (c, zaman, v, r, i) => {
    if (!Number.isFinite(v)) return { time: zaman };
    if (c.yon && !(r.yon[i] === c.yon && (i + 1 >= r.yon.length || r.yon[i + 1] === c.yon))) return { time: zaman, value: v, color: "transparent" };
    return { time: zaman, value: v, ...(c.tip === "histogram" ? { color: histRengi(v) } : {}) };
  };

  // Pencerenin dilimini baştan verir.
  function dilimYaz() {
    if (!gosterge.acik(t.kimlik) || !durum.mumlar || durum.i < 0) return serileriKaldir();
    serileriKur();
    const pp = p(), m = durum.mumlar, bas = durum.ofset, bit = durum.bitis;
    const s = Math.max(0, bas - isinma(pp));
    const r = hesap(s, bit, pp);
    kilitli(() => t.cizgiler.forEach((c, ci) => {
      const dizi = r[c.a], veri = new Array(bit - bas + 1);
      for (let j = bas; j <= bit; j++) veri[j - bas] = nokta(c, m[j][0], dizi[j - s], r, j - s);
      d.seriler[ci].setData(veri);
    }));
  }

  // Son açık mum (durum.i) grafikteyse yalnız onun değeri hesaplanıp yerinde güncellenir.
  function sonYaz() {
    if (!gosterge.acik(t.kimlik) || !d.seriler || durum.bitis !== durum.i || durum.i < 0) return;
    const pp = p(), j = durum.i, s = Math.max(0, Math.min(durum.ofset, j) - isinma(pp));
    const r = hesap(s, j, pp), zaman = durum.mumlar[j][0];
    t.cizgiler.forEach((c, ci) => {
      // Yönlü çizgide önceki noktanın rengi bu mumun yönüne bağlı: grafikteyse yerinde (historicalUpdate) yeniden yazılır.
      if (c.yon && j - 1 >= durum.ofset && j - 1 >= s) d.seriler[ci].update(nokta(c, durum.mumlar[j - 1][0], r[c.a][j - 1 - s], r, j - 1 - s), true);
      d.seriler[ci].update(nokta(c, zaman, r[c.a][j - s], r, j - s));
    });
  }

  const girdiId = (q) => `${t.kimlik}-${q.a}`;
  gosterge.ekle({
    kimlik: t.kimlik, ad: t.ad, kod: t.kod, tur: t.tur, sira: t.sira, varsayilanAcik: false,
    kur: dilimYaz,
    pencere: dilimYaz,
    mum: sonYaz,
    sonMum: sonYaz,
    bolmeSerisi: () => (t.bolme ? d.seriler?.[0] : null),
    ozet: () => Object.values(p()).map((v) => v.toLocaleString("tr-TR")).join(" "),
    tema() {
      if (!d.seriler) return;
      t.cizgiler.forEach((c, ci) => d.seriler[ci].applyOptions({ color: renk(c) }));
      dilimYaz();
    },
    // Ayar bölümü: çizgi renkleri ve her parametre için bir sayı kutusu. Geçerli her değer anında uygulanır;
    // geçersizde kenar kızarır, kutudan çıkınca ayardaki değere döner.
    menu(kap) {
      gosterge.anahtar(t.kimlik, `var(--m-${t.cizgiler[0].renk})`, t.ad);
      kap.innerHTML = `<div class="kg-cizgiler">${t.cizgiler.map((c) =>
        `<span class="kg-cizgi"><span class="cizgi-ornek" style="background:var(--m-${c.renk})"></span>${kacis(c.ad)}</span>`).join("")}</div>
        ${t.parametreler.map((q) => `<div class="gosterge-bas">
          <label for="${girdiId(q)}" class="ikincil">${kacis(q.ad)}</label>
          <input id="${girdiId(q)}" type="number" class="girdi kucuk" min="${q.min}" max="${q.max}" step="${q.adim || 1}" inputmode="decimal">
        </div>`).join("")}`;
      for (const q of t.parametreler) {
        const el = kap.querySelector("#" + girdiId(q));
        dinle(el, "input", () => {
          const v = Number(el.value), gecerli = el.value.trim() !== "" && Number.isFinite(v) && v >= q.min && v <= q.max &&
            (q.adim && q.adim < 1 ? true : Number.isInteger(v));
          el.classList.toggle("hatali", !gecerli);
          if (!gecerli) return;
          ayar.gostergeAyar = { ...(ayar.gostergeAyar || {}), [t.kimlik]: { ...(ayar.gostergeAyar?.[t.kimlik] || {}), [q.a]: v } };
          ayarKaydet();
          dilimYaz();
        }, t.kimlik);
        dinle(el, "change", () => this.menuYaz(), t.kimlik);
      }
    },
    menuYaz() {
      const pp = p();
      for (const q of t.parametreler) {
        const el = document.getElementById(girdiId(q));
        if (!el) continue;
        el.value = pp[q.a];
        el.classList.remove("hatali");
      }
    },
  });
  return d;
}

// ─── Göstergeler ─────────────────────────────────────────────────────────────
klasikGosterge({
  kimlik: "sma", ad: "Basit Hareketli Ortalama", kod: "SMA", tur: "ort", sira: 100,
  parametreler: [{ a: "uzunluk", ad: "Uzunluk", v: 20, min: 1, max: 1000 }],
  cizgiler: [{ a: "ort", ad: "SMA", renk: "uyari" }],
});
klasikGosterge({
  kimlik: "ema", ad: "Üstel Hareketli Ortalama", kod: "EMA", tur: "ort", sira: 110,
  parametreler: [{ a: "uzunluk", ad: "Uzunluk", v: 50, min: 1, max: 1000 }],
  cizgiler: [{ a: "ort", ad: "EMA", renk: "gosterge-3" }],
});
klasikGosterge({
  kimlik: "boll", ad: "Bollinger Bantları", kod: "BOLL", tur: "bant", sira: 200,
  parametreler: [{ a: "uzunluk", ad: "Uzunluk", v: 20, min: 2, max: 500 }, { a: "carpan", ad: "Standart sapma", v: 2, min: 0.1, max: 10, adim: 0.1 }],
  cizgiler: [{ a: "ust", ad: "Üst bant", renk: "gosterge-4", kalinlik: 1 }, { a: "orta", ad: "Orta (SMA)", renk: "uyari", kalinlik: 1 },
    { a: "alt", ad: "Alt bant", renk: "gosterge-4", kalinlik: 1 }],
});
klasikGosterge({
  kimlik: "supertrend", ad: "Supertrend", kod: "STREND", tur: "trend", sira: 300,
  parametreler: [{ a: "uzunluk", ad: "ATR uzunluğu", v: 10, min: 1, max: 200 }, { a: "carpan", ad: "Çarpan", v: 3, min: 0.1, max: 20, adim: 0.1 }],
  cizgiler: [{ a: "st", yon: 1, ad: "Yükseliş", renk: "kazanc", kalinlik: 2 }, { a: "st", yon: -1, ad: "Düşüş", renk: "zarar", kalinlik: 2 }],
});
klasikGosterge({
  kimlik: "rsi", ad: "Göreli Güç Endeksi", kod: "RSI", tur: "osilator", sira: 500, bolme: true,
  parametreler: [{ a: "uzunluk", ad: "Uzunluk", v: 14, min: 2, max: 200 }],
  cizgiler: [{ a: "rsi", ad: "RSI", renk: "gosterge-2" }],
  seviyeler: [70, 30],
});
klasikGosterge({
  kimlik: "macd", ad: "MACD", kod: "MACD", tur: "osilator", sira: 510, bolme: true,
  parametreler: [{ a: "hizli", ad: "Hızlı", v: 12, min: 1, max: 200 }, { a: "yavas", ad: "Yavaş", v: 26, min: 1, max: 400 },
    { a: "sinyal", ad: "Sinyal", v: 9, min: 1, max: 100 }],
  cizgiler: [{ a: "hist", ad: "Histogram", renk: "kazanc", tip: "histogram" }, { a: "macd", ad: "MACD", renk: "gosterge-1" },
    { a: "sinyal", ad: "Sinyal", renk: "uyari" }],
});
klasikGosterge({
  kimlik: "stochrsi", ad: "Stokastik RSI", kod: "STOCHRSI", tur: "osilator", sira: 520, bolme: true,
  parametreler: [{ a: "rsi", ad: "RSI uzunluğu", v: 14, min: 2, max: 200 }, { a: "stok", ad: "Stokastik uzunluğu", v: 14, min: 2, max: 200 },
    { a: "k", ad: "%K yumuşatma", v: 3, min: 1, max: 50 }, { a: "d", ad: "%D yumuşatma", v: 3, min: 1, max: 50 }],
  cizgiler: [{ a: "k", ad: "%K", renk: "gosterge-1" }, { a: "d", ad: "%D", renk: "uyari" }],
  seviyeler: [80, 20],
});
klasikGosterge({
  kimlik: "atr", ad: "Ortalama Gerçek Aralık", kod: "ATR", tur: "volatilite", sira: 600, bolme: true,
  parametreler: [{ a: "uzunluk", ad: "Uzunluk", v: 14, min: 1, max: 500 }],
  cizgiler: [{ a: "atr", ad: "ATR", renk: "zarar" }],
});

modulHazir("klasik");
