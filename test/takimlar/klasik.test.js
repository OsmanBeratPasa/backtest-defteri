"use strict";

// Klasik göstergeler (js/gosterge/klasik.js) ve Göstergeler penceresi (js/gosterge/cekirdek.js):
// SMA, EMA, Bollinger, Supertrend, RSI, MACD, Stokastik RSI, ATR değerleri bütün geçmişten yapılan bağımsız kaba kuvvet
// hesapla aynı; ayrı bölme açılır/kalkar; replay'de artımlı = baştan; gelecek sızıntısı yok. Pencere: arama, türler,
// favori, sayaç; grafikteki satır: özet, gizle, ayarlar, kaldır; ayarlar ve kalıcılık.
const { DEPO, replayKonumu, ac, yenile, depoOku, metin } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });

  // ─── Kaba kuvvet: 0. mumdan k. muma bütün geçmiş, sayfadaki hesaptan bağımsız ───
  const kaba = (kimlik, k, p) => s.calistir((kimlik, k, p) => {
    const m = durum.mumlar.slice(0, k + 1), K = m.map((x) => x[4]);
    const sma = (a, n, i) => { if (i < n - 1) return NaN; let t = 0; for (let j = i - n + 1; j <= i; j++) t += a[j]; return t / n; };
    // Üstel ortalama: ilk n geçerli değerin ortalamasıyla başlar (TradingView'deki gibi).
    const ema = (a, n, alfa) => {
      const o = []; let onc = NaN, t = 0, c = 0;
      for (const v of a) {
        if (!Number.isFinite(v)) { o.push(NaN); continue; }
        if (Number.isNaN(onc)) { t += v; c++; if (c === n) onc = t / n; o.push(c === n ? onc : NaN); continue; }
        onc = alfa * v + (1 - alfa) * onc; o.push(onc);
      }
      return o;
    };
    const rsi = (n) => {
      const g = [NaN], l = [NaN];
      for (let i = 1; i < K.length; i++) { g.push(Math.max(K[i] - K[i - 1], 0)); l.push(Math.max(K[i - 1] - K[i], 0)); }
      const ag = ema(g, n, 1 / n), al = ema(l, n, 1 / n);
      return ag.map((x, i) => (Number.isNaN(x) ? NaN : al[i] === 0 ? (x === 0 ? 50 : 100) : 100 - 100 / (1 + x / al[i])));
    };
    const tr = m.map((x, i) => (i === 0 ? x[2] - x[3] : Math.max(x[2] - x[3], Math.abs(x[2] - m[i - 1][4]), Math.abs(x[3] - m[i - 1][4]))));
    const atr = (n) => ema(tr, n, 1 / n);
    const son = (a) => a[a.length - 1];
    if (kimlik === "sma") return [sma(K, p.uzunluk, k)];
    if (kimlik === "ema") return [son(ema(K, p.uzunluk, 2 / (p.uzunluk + 1)))];
    if (kimlik === "boll") {
      const o = sma(K, p.uzunluk, k); let v = 0;
      for (let j = k - p.uzunluk + 1; j <= k; j++) v += (K[j] - o) ** 2;
      const sd = Math.sqrt(v / p.uzunluk);
      return [o + p.carpan * sd, o, o - p.carpan * sd];
    }
    if (kimlik === "rsi") return [son(rsi(p.uzunluk))];
    if (kimlik === "atr") return [son(atr(p.uzunluk))];
    if (kimlik === "macd") {
      const h = ema(K, p.hizli, 2 / (p.hizli + 1)), y = ema(K, p.yavas, 2 / (p.yavas + 1));
      const mc = h.map((x, i) => x - y[i]), sg = ema(mc, p.sinyal, 2 / (p.sinyal + 1));
      return [son(mc) - son(sg), son(mc), son(sg)];
    }
    if (kimlik === "stochrsi") {
      const r = rsi(p.rsi), st = r.map((x, i) => {
        if (i < p.stok - 1) return NaN;
        const w = r.slice(i - p.stok + 1, i + 1);
        if (w.some((z) => !Number.isFinite(z))) return NaN;
        const en = Math.min(...w), eb = Math.max(...w);
        return eb === en ? 50 : ((x - en) / (eb - en)) * 100;
      });
      const kk = st.map((_, i) => sma(st, p.k, i)), dd = kk.map((_, i) => sma(kk, p.d, i));
      return [son(kk), son(dd)];
    }
    if (kimlik === "supertrend") {
      const a = atr(p.uzunluk); let ust = NaN, alt = NaN, yon = 1, deger = NaN;
      for (let i = 0; i < m.length; i++) {
        if (!Number.isFinite(a[i])) continue;
        const hl = (m[i][2] + m[i][3]) / 2, tu = hl + p.carpan * a[i], ta = hl - p.carpan * a[i], ok = i > 0 ? m[i - 1][4] : NaN;
        const yu = Number.isNaN(ust) || tu < ust || ok > ust ? tu : ust;
        const ya = Number.isNaN(alt) || ta > alt || ok < alt ? ta : alt;
        if (!Number.isNaN(ust)) { if (yon === 1 && m[i][4] < ya) yon = -1; else if (yon === -1 && m[i][4] > yu) yon = 1; }
        ust = yu; alt = ya; deger = yon === 1 ? alt : ust;
      }
      return [deger, yon];
    }
    return null;
  }, kimlik, k, p);

  // Supertrend yönleri 0..son arası, sayfadaki hesaptan bağımsız (kaba'daki döngünün aynısı, bütün dizi).
  const kabaYonler = (son, p) => s.calistir((son, p) => {
    const m = durum.mumlar.slice(0, son + 1);
    const tr = m.map((x, i) => (i === 0 ? x[2] - x[3] : Math.max(x[2] - x[3], Math.abs(x[2] - m[i - 1][4]), Math.abs(x[3] - m[i - 1][4]))));
    const a = []; let onc = NaN, t = 0, c = 0;
    for (const v of tr) { if (Number.isNaN(onc)) { t += v; c++; if (c === p.uzunluk) onc = t / p.uzunluk; a.push(c === p.uzunluk ? onc : NaN); continue; } onc = (v + (p.uzunluk - 1) * onc) / p.uzunluk; a.push(onc); }
    let ust = NaN, alt = NaN, yon = 1; const yonler = [];
    for (let i = 0; i < m.length; i++) {
      if (Number.isFinite(a[i])) {
        const hl = (m[i][2] + m[i][3]) / 2, tu = hl + p.carpan * a[i], ta = hl - p.carpan * a[i], ok = i > 0 ? m[i - 1][4] : NaN;
        const yu = Number.isNaN(ust) || tu < ust || ok > ust ? tu : ust;
        const ya = Number.isNaN(alt) || ta > alt || ok < alt ? ta : alt;
        if (!Number.isNaN(ust)) { if (yon === 1 && m[i][4] < ya) yon = -1; else if (yon === -1 && m[i][4] > yu) yon = 1; }
        ust = yu; alt = ya;
      }
      yonler.push(yon);
    }
    return yonler;
  }, son, p);
  // Supertrend renkleri: LWC'de i → i+1 parçası i'nin rengini alır. Yükseliş çizgisinde i görünür ⇔ yon[i] ve yon[i+1]
  // ikisi de 1 (son noktada yalnız yon[i]); düşüşte -1. Dönüşte iki bant arasına çapraz çizgi çekilmez.
  const supertrendRenkHatasi = async (ofset, bitis) => {
    const yon = await kabaYonler(bitis, P.supertrend);
    const renk = await s.calistir((ofset, bitis) => {
      const seriler = grafik.panes().flatMap((p) => p.getSeries()).filter((x) => x.__kg === "supertrend");
      return seriler.map((x) => { const v = x.data(); return v.slice(-(bitis - ofset + 1)).map((d) => ("value" in d ? d.color !== "transparent" : null)); });
    }, ofset, bitis);
    let hata = 0, donus = 0;
    for (let j = ofset; j <= bitis; j++) {
      if (j < bitis && yon[j] !== yon[j + 1]) donus++;
      for (const [ci, y] of [[0, 1], [1, -1]]) {
        const g = renk[ci][j - ofset];
        if (g === null) continue;
        if (g !== (yon[j] === y && (j === bitis || yon[j + 1] === y))) hata++;
      }
    }
    return { hata, donus };
  };

  // Grafikteki seriler: göstergenin k. mumdaki değerleri (çizgi sırasıyla).
  const grafikDegeri = (kimlik, k) => s.calistir((kimlik, k) => {
    const zaman = durum.mumlar[k][0];
    const seriler = grafik.panes().flatMap((p) => p.getSeries()).filter((x) => x.__kg === kimlik);
    return seriler.map((x) => { const n = x.data().find((d) => d.time === zaman); return n && "value" in n ? [n.value, n.color ?? null] : null; });
  }, kimlik, k);
  // Seri sahibini işaretlemek için: göstergenin serilerini sayfadan bulmak (tanımın bolmeSerisi'ne güvenmeden).
  const isaretle = (kimlik) => s.calistir((kimlik) => {
    const once = new Set(window.__kgOnce || []);
    const simdi = grafik.panes().flatMap((p) => p.getSeries());
    for (const x of simdi) if (!once.has(x) && !x.__kg) x.__kg = kimlik;
    window.__kgOnce = simdi;
    return simdi.filter((x) => x.__kg === kimlik).length;
  }, kimlik);
  await s.calistir(() => { window.__kgOnce = grafik.panes().flatMap((p) => p.getSeries()); });

  // Satırın düğmeleri yalnız üstüne gelince görünür: fare satırın koduna götürülür (tıklanmaz).
  const satirUstune = async (kimlik) => {
    const k = await s.kutu(`.gl-satir[data-gosterge="${kimlik}"] .gl-kod`);
    await s.fare("mouseMoved", k.ox, k.oy);
    await s.kare(1);
  };
  const ac_ = (kimlik) => s.calistir((k) => gosterge.acKapat(k, true), kimlik);
  const kapat = (kimlik) => s.calistir((k) => gosterge.acKapat(k, false), kimlik);
  const yakin = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

  // ─── 1. İlk açılış: sekizi de kapalı, pencerede yerinde ──────────────────
  const KLASIK = ["sma", "ema", "boll", "supertrend", "rsi", "macd", "stochrsi", "atr"];
  t.esit(await s.calistir((l) => l.map((k) => gosterge.acik(k)), KLASIK), KLASIK.map(() => false), "ilk açılışta klasik göstergeler kapalı");
  const bolme0 = await s.calistir(() => grafik.panes().length);

  // ─── 2. Değerler: kaba kuvvetle aynı (pencerenin son, orta ve ilk mumunda) ───
  const P = {
    sma: { uzunluk: 20 }, ema: { uzunluk: 50 }, boll: { uzunluk: 20, carpan: 2 }, supertrend: { uzunluk: 10, carpan: 3 },
    rsi: { uzunluk: 14 }, macd: { hizli: 12, yavas: 26, sinyal: 9 }, stochrsi: { rsi: 14, stok: 14, k: 3, d: 3 }, atr: { uzunluk: 14 },
  };
  for (const kimlik of KLASIK) {
    await ac_(kimlik);
    await s.kare(2);
    const seriSayisi = await isaretle(kimlik);
    const { ofset, bitis } = await s.calistir(() => ({ ofset: durum.ofset, bitis: durum.bitis }));
    for (const k of [bitis, Math.floor((ofset + bitis) / 2), ofset]) {
      const g = await grafikDegeri(kimlik, k), b = await kaba(kimlik, k, P[kimlik]);
      if (kimlik === "supertrend") {
        const gorunen = g.findIndex((x) => x && x[1] !== "transparent");
        const deger = (g.find((x) => x) || [NaN])[0];
        t.dogru(yakin(deger, b[0]), `supertrend ${k}. mum: değer kaba kuvvetle aynı (${deger} / ${b[0]})`);
        // Görünen parça yönü gösterir (0: yükseliş yeşil, 1: düşüş kırmızı); dönüşten hemen sonraki mumda ikisi de saydam olabilir.
        t.dogru(gorunen === -1 || gorunen === (b[1] === 1 ? 0 : 1), `supertrend ${k}. mum: görünen parça yönle aynı`);
        continue;
      }
      t.esit(g.length, seriSayisi, `${kimlik}: ${seriSayisi} seri`);
      t.dogru(g.every((x, i) => x && yakin(x[0], b[i])), `${kimlik} ${k}. mum: kaba kuvvetle aynı (${JSON.stringify(g.map((x) => x && x[0]))} / ${JSON.stringify(b)})`);
    }
    if (kimlik === "supertrend") {
      const r = await supertrendRenkHatasi(ofset, bitis);
      t.dogru(r.hata === 0 && r.donus > 0, `supertrend: görünen parçalar yalnız iki ucu aynı yöndeyken (hata ${r.hata}, pencerede ${r.donus} dönüş)`);
      // Replay'de dönüşü geçerek ilerle: artımlı renkler (önceki noktanın yerinde güncellenmesi) baştan hesapla aynı.
      const yonler = await kabaYonler(await s.calistir(() => durum.mumlar.length - 1), P.supertrend);
      const i0 = await s.calistir(() => durum.i);
      let j = i0 + 1;
      while (j < yonler.length - 1 && yonler[j] === yonler[i0]) j++;
      const adim = j - i0 + 1; // dönüş mumu ve bir sonrası açılsın
      await s.calistir(() => document.activeElement.blur());
      for (let k = 0; k < adim; k++) await s.tus("ArrowRight");
      await s.kare(2);
      const oku = () => s.calistir(() => grafik.panes().flatMap((p) => p.getSeries()).filter((x) => x.__kg === "supertrend")
        .map((x) => x.data().slice(-40).map((d) => [d.time, d.value ?? null, d.color ?? null])));
      const artimli = await oku();
      await s.calistir(() => gosterge.bul("supertrend").kur());
      await s.kare(2);
      t.esit(artimli, await oku(), `supertrend: dönüşü geçen ${adim} mumluk artımlı ilerleme = baştan hesap (renkler dahil)`);
      const r2 = await supertrendRenkHatasi(await s.calistir(() => durum.i) - 39, await s.calistir(() => durum.i));
      t.dogru(r2.hata === 0 && r2.donus > 0, `supertrend ilerleme sonrası renkler doğru (hata ${r2.hata}, ${r2.donus} dönüş)`);
      for (let k = 0; k < adim; k++) await s.tus("ArrowLeft");
      await s.kare(2);
    }
    // Gelecek sızıntısı yok: açılmamış mumların kapanışı bozulunca değer değişmez.
    const once = await grafikDegeri(kimlik, bitis);
    await s.calistir(() => {
      window.__yedek = durum.mumlar.slice(durum.i + 1).map((x) => x.slice());
      for (let j = durum.i + 1; j < durum.mumlar.length; j++) { durum.mumlar[j][4] *= 3; durum.mumlar[j][2] *= 3; }
    });
    await s.calistir((k) => gosterge.bul(k).kur(), kimlik);
    t.esit(await grafikDegeri(kimlik, bitis), once, `${kimlik}: gelecekteki mumlar değişince değer değişmez`);
    await s.calistir(() => { window.__yedek.forEach((x, n) => { durum.mumlar[durum.i + 1 + n] = x; }); });
    await kapat(kimlik);
    await s.kare(2);
  }
  t.esit(await s.calistir(() => grafik.panes().length), bolme0, "kapatılan göstergelerin bölmeleri kalkar");

  // ─── 3. Ayrı bölme ve replay'de artımlı = baştan ─────────────────────────
  await ac_("rsi");
  await ac_("macd");
  await s.kare(2);
  await isaretle("rsi");
  t.esit(await s.calistir(() => grafik.panes().length), bolme0 + 2, "RSI ve MACD kendi bölmelerinde");
  await s.calistir(() => document.activeElement.blur());
  for (let k = 0; k < 3; k++) await s.tus("ArrowRight");
  await s.kare(2);
  const iSon = await s.calistir(() => durum.i);
  const artimli = [await grafikDegeri("rsi", iSon), await grafikDegeri("macd", iSon)];
  await s.calistir(() => { gosterge.bul("rsi").kur(); gosterge.bul("macd").kur(); });
  t.esit([await grafikDegeri("rsi", iSon), await grafikDegeri("macd", iSon)], artimli, "replay'de yeni mum: artımlı güncelleme = baştan hesap");
  t.dogru(yakin(artimli[0][0][0], (await kaba("rsi", iSon, P.rsi))[0]), "yeni mumdaki RSI kaba kuvvetle aynı");

  // ─── 4. Grafikteki satırlar: bölmenin üstünde, özet, gizle, kaldır ─────────
  await s.kare(3);
  const satir = await s.calistir(() => {
    const el = document.querySelector('.gl-bolme .gl-satir[data-gosterge="rsi"]');
    const bolme = grafik.panes()[rsiBolmeIndeksi()].getHTMLElement().getBoundingClientRect();
    function rsiBolmeIndeksi() { return grafik.panes().findIndex((p) => p.getSeries().some((x) => x.__kg === "rsi")); }
    const r = el?.getBoundingClientRect();
    return { var: !!el, metin: el?.textContent.replace(/\s+/g, " ").trim(), icinde: !!r && r.top >= bolme.top && r.top < bolme.top + 30 };
  });
  t.esit([satir.var, satir.metin, satir.icinde], [true, "RSI 14", true], "RSI satırı kendi bölmesinin sol üstünde, özetiyle");
  await satirUstune("rsi");
  await s.ogeyeTikla('.gl-satir[data-gosterge="rsi"] [data-gl="goz"]');
  await s.kare(2);
  t.esit(await s.calistir(() => [gosterge.secili("rsi"), gosterge.acik("rsi"), !!document.querySelector('.gl-satir.gizli[data-gosterge="rsi"]'),
    grafik.panes().length]), [true, false, true, await s.calistir((b) => b + 1, bolme0)], "göz: gizlenir (bölme kalkar), satır soluk kalır, seçim sürer");
  await s.ogeyeTikla('.gl-satir[data-gosterge="rsi"] [data-gl="goz"]');
  await s.kare(2);
  t.esit(await s.calistir(() => [gosterge.acik("rsi"), grafik.panes().length]), [true, await s.calistir((b) => b + 2, bolme0)], "göz yeniden: geri gelir");

  // Ayarlar: satırdaki dişli sağ sütunda paneli açar; uzunluk değişince değer ve özet değişir.
  await satirUstune("rsi");
  await s.ogeyeTikla('.gl-satir[data-gosterge="rsi"] [data-gl="ayar"]');
  await s.kare(2);
  t.esit(await s.calistir(() => [!!document.querySelector('.bl-pencere [data-gosterge-ayar="rsi"]'), document.querySelector("#rsi-uzunluk").value]),
    [true, "14"], "dişli: ayar paneli açılır, uzunluk 14");
  await s.ogeyeTikla("#rsi-uzunluk", { sayi: 3 });
  await s.yaz("21");
  await s.kare(3);
  await isaretle("rsi");
  const i2 = await s.calistir(() => durum.i);
  const g21 = await s.calistir((k) => gosterge.bul("rsi").bolmeSerisi().data().find((d) => d.time === durum.mumlar[k][0]).value, i2), k21 = (await kaba("rsi", i2, { uzunluk: 21 }))[0];
  t.dogru(yakin(g21, k21), `uzunluk 21: değer kaba kuvvetle aynı (${g21} / ${k21})`);
  t.esit(await metin(s, '.gl-satir[data-gosterge="rsi"]'), "RSI 21", "satırın özeti 21");
  await s.ogeyeTikla("#rsi-uzunluk", { sayi: 3 });
  await s.yaz("0");
  await s.kare(2);
  t.esit(await s.calistir(() => [document.querySelector("#rsi-uzunluk").classList.contains("hatali"), ayar.gostergeAyar.rsi.uzunluk]), [true, 21],
    "geçersiz uzunluk: kutu kızarır, ayar değişmez");
  await s.calistir(() => pencere.kapat());

  await satirUstune("macd");
  await s.ogeyeTikla('.gl-satir[data-gosterge="macd"] [data-gl="kaldir"]');
  await s.kare(2);
  t.esit(await s.calistir(() => [gosterge.secili("macd"), !!document.querySelector('.gl-satir[data-gosterge="macd"]'), grafik.panes().length]),
    [false, false, await s.calistir((b) => b + 1, bolme0)], "kaldır: gösterge, satırı ve bölmesi kalkar");

  // ─── 5. Pencere: arama, türler, favori, sayaç ─────────────────────────────
  await s.ogeyeTikla("#gostergeler");
  await s.kare(2);
  const listede = () => s.calistir(() => [...document.querySelectorAll("#gp-liste [data-gosterge]")].map((e) => e.dataset.gosterge));
  t.esit([await s.calistir(() => document.activeElement.id), await metin(s, "#gp-sayac")], ["gp-ara", "3 açık"], "açılınca odak aramada; sayaç grafikteki gösterge sayısı");
  await s.yaz("rsi");
  await s.kare(1);
  t.esit(await listede(), ["rsi", "stochrsi"], "aramada adı ya da kodu uyanlar");
  await s.calistir(() => { const a = document.querySelector("#gp-ara"); a.value = ""; a.dispatchEvent(new Event("input")); });
  await s.ogeyeTikla('[data-gp-filtre="osilator"]');
  t.esit(await listede(), ["rsi", "macd", "stochrsi"], "tür: Osilatörler ve momentum");
  await s.ogeyeTikla('[data-gp-filtre="grafikte"]');
  t.esit(await listede(), ["vwap", "rvwap", "rsi"], "Grafikteki: eklenmiş olanlar");
  await s.ogeyeTikla('#gp-liste [data-gosterge="rsi"] .gp-yildiz');
  await s.ogeyeTikla('[data-gp-filtre="favori"]');
  t.esit(await listede(), ["rsi"], "yıldız: favorilere girer");
  await s.ogeyeTikla('[data-gp-filtre="hepsi"]');
  await s.ogeyeTikla('#gp-liste [data-gosterge="atr"] .gp-ad');
  await s.kare(2);
  t.esit(await s.calistir(() => [gosterge.secili("atr"), document.querySelector("#atr-ac").checked, document.querySelector("#gp-sayac").textContent]),
    [true, true, "4 açık"], "satıra tıklamak ekler; anahtar ve sayaç güncellenir");
  await s.tus("Escape");
  await s.kare(1);
  t.esit(await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")), false, "Esc pencereyi kapatır");

  // ─── 6. Kalıcılık ────────────────────────────────────────────────────────
  const a = await depoOku(s, DEPO.ayar);
  t.esit([a.gosterge.rsi, a.gosterge.atr, a.gostergeAyar.rsi.uzunluk, a.gostergeFavori], [true, true, 21, ["rsi"]], "seçim, ayar ve favori depoda");
  await yenile(s);
  await s.kare(3);
  t.esit(await s.calistir(() => [gosterge.acik("rsi"), gosterge.acik("atr"), gosterge.acik("macd"), document.querySelector("#rsi-uzunluk").value,
    [...document.querySelectorAll(".gl-satir")].map((e) => e.dataset.gosterge)]),
  [true, true, false, "21", ["vwap", "rvwap", "rsi", "atr"]], "yenilemede seçim, ayar ve grafikteki satırlar korunur");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
