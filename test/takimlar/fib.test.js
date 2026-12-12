"use strict";

// Fibonacci: çizim başına stil, ayar penceresi (Seviyeler / Stil / Etiketler / Seçenekler), şablonlar, hazır
// şablonlar, varsayılan stil, eski ortak ayarlı depo, koyu tema. Fare ve klavye gerçek girdi olarak gönderilir.
// Seviye fiyatları burada bağımsız hesaplanır: fiyat = sıfır + (bir − sıfır) × seviye.
const fs = require("node:fs");
const path = require("node:path");
const { DEPO, SAAT, replayKonumu, ac, yenile, hazirBekle, depoOku, depoYaz, yer, bildirimler } = require("./_yardimci");

const FABRIKA = {
  seviyeler: [
    { d: -0.618, renk: "#9479cc", acik: false }, { d: -0.272, renk: "#b77fae", acik: false },
    { d: 0, renk: "#7b8aa3", acik: true }, { d: 0.236, renk: "#6f93c6", acik: true },
    { d: 0.382, renk: "#4f9fbf", acik: true }, { d: 0.5, renk: "#a98fd8", acik: true },
    { d: 0.618, renk: "#d99a2b", acik: true }, { d: 0.786, renk: "#5f7fd6", acik: true },
    { d: 1, renk: "#7b8aa3", acik: true },
    { d: 1.272, renk: "#b77fae", acik: false }, { d: 1.618, renk: "#9479cc", acik: false },
  ],
  fiyat: true, dolgu: true, uzat: false, ters: false,
  seviyeYazi: true, yuzde: false, etiketYan: "sol", etiketDikey: "ust", yaziBoyutu: "orta",
  kalinlik: 1, cizgi: "duz", tekRenk: false, renk: "#7b8aa3",
  dolguSaydamlik: 0.08, trend: true, trendRenk: "#7b8aa3", solaUzat: false,
};
const P = ".fib-pencere";
const GENISLIK = 1300;      // sahte tuvalin genişliği ("uzat" buraya kadar çizer)
// Türkçe sayılar (Tur 7): fiyat 45.578,93; seviye 0,618; yüzde %61,8.
const trF = (p) => p.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const trS = (d) => d.toLocaleString("tr-TR", { maximumFractionDigits: 4 });
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

module.exports = async (t) => {
  let s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);

  // ─── Yardımcılar ───────────────────────────────────────────────────────────
  const cizimi = (id) => s.calistir((id) => JSON.parse(JSON.stringify(cizim.depo.BTCUSDT.find((x) => x.id === id))), id);
  const stil = (id) => s.calistir((id) => JSON.parse(JSON.stringify(cizimStili(cizim.depo.BTCUSDT.find((x) => x.id === id)))), id);
  const kayitli = async (id) => (await depoOku(s, DEPO.cizim)).BTCUSDT.find((x) => x.id === id);
  const varsayilan = async () => (await depoOku(s, DEPO.ayar))?.stil?.fib ?? null;
  const hal = () => s.calistir(() => ({ secili: cizim.secili, arac: cizim.arac }));
  // Çizimi kaydeden sahte bir tuvale çizdirir: çizgiler (renk, kalınlık, desen, uçlar), dolgular, yazılar.
  const cizdir = (id, secili = false) => s.calistir((id, secili, genislik) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id), k = { cizgiler: [], dolgular: [], yazilar: [] };
    let desen = [], yol = [];
    const o = { strokeStyle: null, fillStyle: null, lineWidth: 1, globalAlpha: 1, font: "", textAlign: "left", textBaseline: "alphabetic", lineCap: "butt" };
    const ctx = new Proxy(o, {
      get(o, ad) {
        if (ad in o) return o[ad];
        if (ad === "setLineDash") return (d) => { desen = d; };
        if (ad === "beginPath") return () => { yol = []; };
        if (ad === "moveTo" || ad === "lineTo") return (x, y) => { yol.push([x, y]); };
        if (ad === "stroke") return () => { k.cizgiler.push({ renk: o.strokeStyle, kalinlik: o.lineWidth, desen: desen.join(" "), x1: yol[0][0], y1: yol[0][1], x2: yol[1][0], y2: yol[1][1] }); };
        if (ad === "fillRect") return (x, y, w, h) => { k.dolgular.push({ renk: o.fillStyle, x, y, w, h }); };
        if (ad === "fillText") return (yazi, x, y) => { k.yazilar.push({ yazi, x, y, renk: o.fillStyle, hiza: o.textAlign, taban: o.textBaseline, font: o.font }); };
        if (ad === "measureText") return (m) => ({ width: m.length * 6 });
        return () => {};
      },
      set(o, ad, v) { o[ad] = v; return true; },
    });
    cizim.turler.fib.ciz(ctx, c, { width: genislik, height: 800 }, secili, cizimStili(c));
    k.seviyeler = k.cizgiler.filter((x) => x.y1 === x.y2);
    k.trend = k.cizgiler.filter((x) => x.y1 !== x.y2);
    return k;
  }, id, secili, GENISLIK);
  // Çizimin ekrandaki yeri (grafik kabına göre): iki noktanın x'i ve bir fiyatın y'si; sayfanın çevirisinden bağımsız.
  const ekran = (c) => s.calistir((n) => {
    const m = durum.mumlar, x = (t) => diziX(m.findIndex((v) => v[0] === t));
    return { x1: x(n[0].t), x2: x(n[1].t), y: Object.fromEntries(n.y.map((p) => [p, mumSerisi.priceToCoordinate(p)])) };
  }, c);
  const fiyati = (c, d, ters = false) => { const [bir, sifir] = ters ? [c.n[1].p, c.n[0].p] : [c.n[0].p, c.n[1].p]; return sifir + (bir - sifir) * d; };
  const yleri = async (c, seviyeler, ters) => {
    const fiyatlar = seviyeler.map((d) => fiyati(c, d, ters));
    const e = await ekran({ ...c.n, 0: c.n[0], 1: c.n[1], y: fiyatlar });
    return { ...e, ys: fiyatlar.map((p) => e.y[p]), fiyatlar };
  };
  // 0,5 seviyesinin çizgisi üstünde bu çizimi tutan bir nokta: önce orta, orası başka bir çizimin (üstteki
  // Fibonacci'nin etiketi) altında kaldıysa çizgi boyunca en yakın nokta. Fibonacci yalnızca çizgilerinden tutulur.
  const ortasi = async (c) => {
    const g = await s.kutu("#grafik"), e = await yleri(c, [0.5]);
    const x = await s.calistir((id, x1, x2, y) => {
      const orta = Math.round((x1 + x2) / 2), yari = Math.ceil(Math.abs(x2 - x1) / 2);
      for (let d = 0; d <= yari; d++) {
        for (const xx of [orta - d, orta + d]) if (isabetBul(xx, y)?.c.id === id) return xx;
      }
      return orta;
    }, c.id, e.x1, e.x2, Math.round(e.ys[0]));
    return { x: Math.round(g.x + x), y: Math.round(g.y + e.ys[0]) };
  };
  const fibCiz = async (j1, o1, j2, o2) => {
    const a = await yer(s, j1, o1), b = await yer(s, j2, o2);
    await s.tus("f");
    await s.surukle(a.x, a.y, b.x, b.y);
    await s.kare(2);
    return s.calistir(() => JSON.parse(JSON.stringify(cizim.depo.BTCUSDT.at(-1))));
  };

  // Pencere
  const pencere = () => s.calistir((P) => {
    const el = document.querySelector(P);
    return el ? { baslik: el.querySelector(".bl-pencere-ad").textContent, hedef: el.dataset.fibHedef, sekmeler: [...el.querySelectorAll(".bl-sekme")].map((x) => x.textContent) } : null;
  }, P);
  const satirlar = () => s.calistir((P) => [...document.querySelectorAll(`${P} [data-fib-satir]`)].map((el) =>
    [el.querySelector('[data-fib="acik"] input').checked, el.querySelector('[data-fib="d"] input').value, el.querySelector('[data-fib="renk"]').dataset.renk]), P);
  const satir = (n, alan) => `${P} .fib-sv-liste > [data-fib-satir]:nth-child(${n + 1}) [data-fib="${alan}"]${alan === "d" || alan === "acik" ? " input" : ""}`;
  const sekme = async (ad) => {
    const k = await s.calistir((P, ad) => { const r = [...document.querySelectorAll(`${P} .bl-sekme`)].find((x) => x.textContent === ad).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, P, ad);
    await s.tikla(k[0], k[1]);
    await s.kare(1);
  };
  const tik = async (alan) => { await s.ogeyeTikla(`${P} [data-fib="${alan}"]`); await s.kare(1); };
  const listedenSec = async (alan, deger) => { await tik(alan); await s.ogeyeTikla(`.bl-liste-satir[data-deger="${deger}"]`); await s.kare(1); };
  const kutuyaYaz = async (secici, yazi) => {
    await s.ogeyeTikla(secici);
    await s.calistir(() => document.activeElement.select());
    await s.yaz(yazi);
  };
  const renkSec = async (secici, hex) => {
    await s.ogeyeTikla(secici);
    await kutuyaYaz(".bl-renk-hex", hex);
    await s.tus("Escape");      // yalnızca renk seçiciyi kapatır
  };
  const menuOgesi = async (yazi) => {
    const k = await s.calistir((yazi) => { const el = [...document.querySelectorAll(".bl-acilir .bl-menu-oge")].find((x) => x.querySelector(".bl-menu-yazi").textContent === yazi); if (!el) return null; const r = el.getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; }, yazi);
    if (!k) throw new Error(`Menüde yok: ${yazi}`);
    await s.tikla(k[0], k[1]);
    await s.kare(1);
  };
  const menudekiler = () => s.calistir(() => [...document.querySelectorAll(".bl-acilir .bl-menu-yazi")].map((x) => x.textContent));
  const ac2 = async (c) => { const o = await ortasi(c); await s.ciftTikla(o.x, o.y); await s.kare(2); };
  const kapat = async () => { await s.tus("Escape"); await s.kare(1); };
  const acikSeviyeler = (st) => st.seviyeler.filter((x) => x.acik).map((x) => x.d);

  // ─── İki Fibonacci: fareyle ────────────────────────────────────────────────
  let F1 = await fibCiz(i0 - 75, 0.62, i0 - 55, 0.3);
  let F2 = await fibCiz(i0 - 40, 0.3, i0 - 22, 0.6);
  t.esit([F1.tur, F2.tur, F1.stil ?? null, F2.stil ?? null], ["fib", "fib", null, null], "iki Fibonacci çizildi; yeni çizimin kendi stili yok (varsayılanı izler)");
  t.esit([await stil(F1.id), await varsayilan()], [FABRIKA, null], "ilk açılışta stil fabrika ayarı; ayar deposuna bir şey yazılmadı");
  await kapat();      // seçimi bırak
  const F2_ILK = await cizdir(F2.id);

  // Çizim: fabrika ayarıyla 7 seviye, bağımsız hesaplanan fiyatların yerinde; çizgiler piksele oturur.
  {
    const k = await cizdir(F1.id), e = await yleri(F1, [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]);
    const sirali = [...k.seviyeler].sort((a, b) => b.y1 - a.y1), beklenen = [...e.ys].sort((a, b) => b - a);
    t.esit([k.seviyeler.length, k.trend.length, k.dolgular.length, k.yazilar.length], [7, 1, 6, 7], "7 seviye çizgisi, trend çizgisi, 6 dolgu bandı, 7 etiket");
    t.dogru(sirali.every((c, n) => Math.abs(c.y1 - beklenen[n]) <= 0.5001), `seviye çizgileri bağımsız hesaplanan fiyatların y'sinde (${sirali.map((c) => c.y1)} ↔ ${beklenen.map((y) => y.toFixed(2))})`);
    t.dogru(k.seviyeler.every((c) => Math.abs((c.y1 % 1) - 0.5) < 1e-9 && Number.isInteger(c.x1) && Number.isInteger(c.x2) && c.kalinlik === 1), "1 px çizgiler yarım piksele oturur, uçları tam piksel (keskin çizgi)");
    t.esit([k.seviyeler[0].x1, k.seviyeler[0].x2], [Math.round(Math.min(e.x1, e.x2)), Math.round(Math.max(e.x1, e.x2))], "çizgiler iki nokta arasında");
    t.esit(k.seviyeler.map((c) => c.renk), ["#7b8aa3", "#6f93c6", "#4f9fbf", "#a98fd8", "#d99a2b", "#5f7fd6", "#7b8aa3"], "her seviye kendi renginde");
    t.esit(k.dolgular.map((d) => d.renk), ["#6f93c6", "#4f9fbf", "#a98fd8", "#d99a2b", "#5f7fd6", "#7b8aa3"].map((r) => rgba(r, 0.08)), "dolgu bantları üst seviyenin renginde, %8 opak");
    // Bantlar temiz: tam piksel, üst üste binmez, aralarında boşluk kalmaz.
    const bant = [...k.dolgular].sort((a, b) => a.y - b.y);
    t.dogru(bant.every((d, n) => Number.isInteger(d.y) && Number.isInteger(d.h) && d.h > 0 && (n === 0 || d.y === bant[n - 1].y + bant[n - 1].h)), "dolgu bantları tam pikselde, bitişik ve çakışmasız");
    t.esit(k.yazilar.map((y) => y.yazi), e.fiyatlar.map((p, n) => `${trS([0, 0.236, 0.382, 0.5, 0.618, 0.786, 1][n])} (${trF(p)})`), "etiket: seviye (fiyat)");
    // Etiket çizginin üstünde durur, çizgiye değmez.
    t.dogru(k.yazilar.every((y, n) => y.taban === "bottom" && y.y <= k.seviyeler[n].y1 - 2 && y.x === k.seviyeler[n].x1 + 4 && y.renk === k.seviyeler[n].renk), "etiket çizginin üstünde, solda, seviyenin renginde; çizgiyle çakışmaz");
    t.esit([k.trend[0].desen, k.trend[0].renk], ["4 4", "#7b8aa3"], "trend çizgisi kesikli");
    // Seçiliyken belirgin: çizgi kalınlaşır (2 px → tam piksele oturur), dolgu koyulaşır.
    const sec = await cizdir(F1.id, true);
    t.dogru(sec.seviyeler.every((c) => c.kalinlik === 2 && Number.isInteger(c.y1)) && sec.dolgular[0].renk === rgba("#6f93c6", 0.12), "seçili Fibonacci: 2 px çizgi (tam pikselde), dolgu 1,5 kat");
    // Gerçek tuvalde piksel: 0,5 seviyesinin çizgisi tam yeşil ve 1 piksel.
    const g = await s.kutu("#grafik"), y05 = sirali[3].y1 - 0.5, xo = Math.round((e.x1 + e.x2) / 2) + 3;
    const piksel = (x, y) => s.calistir((x, y) => [...document.querySelectorAll("#grafik canvas")].map((cv) => {
      const r = cv.getBoundingClientRect(), k = document.querySelector("#grafik").getBoundingClientRect();
      const px = x - (r.left - k.left), py = y - (r.top - k.top);
      if (px < 0 || py < 0 || px >= r.width || py >= r.height) return null;
      return [...cv.getContext("2d").getImageData(Math.round(px * cv.width / r.width), Math.round(py * cv.height / r.height), 1, 1).data];
    }).filter(Boolean), x, y);
    const yesil = (p) => p.some((v) => v[0] === 0xa9 && v[1] === 0x8f && v[2] === 0xd8 && v[3] === 255); // 0,5 seviyesinin rengi #a98fd8
    t.dogru(g && yesil(await piksel(xo, y05)) && !yesil(await piksel(xo, y05 - 1)) && !yesil(await piksel(xo, y05 + 1)), "tuvalde 0,5 çizgisi tam renginde ve 1 piksel kalınlığında (bulanık değil)");
  }

  // Tutulan yer: seviye çizgileri, trend çizgisi, etiketler ve uçlar. Seviyelerin arası (dolgu) boştur.
  let o = await ortasi(F1);
  await s.tikla(o.x, o.y);
  t.esit((await hal()).secili, F1.id, "Fibonacci 0,5 çizgisine tıklanınca seçilir");
  await kapat();
  {
    const g = await s.kutu("#grafik");
    // 0,618 ile 0,786 arasındaki bandın içinde, hiçbir çizgiye ve etikete yakın olmayan bir nokta (grafiğe göre).
    const bos = await s.calistir((id) => {
      const c = cizim.depo.BTCUSDT.find((x) => x.id === id), a = cizimStili(c);
      const ya = mumSerisi.priceToCoordinate(fibFiyati(c, 0.618, a)), yb = mumSerisi.priceToCoordinate(fibFiyati(c, 0.786, a));
      const x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
      for (let y = Math.ceil(Math.min(ya, yb)) + 1; y < Math.max(ya, yb) - 1; y++) {
        for (let x = Math.ceil(Math.min(x1, x2)) + 1; x < Math.max(x1, x2) - 1; x++) {
          if (!cizim.turler.fib.isabet(c, x, y) && !isabetBul(x, y)) return { x, y };
        }
      }
      return null;
    }, F1.id);
    t.dogru(!!bos, "seviyelerin arasında (dolgu) tutulmayan bir yer var");
    const once = await cizimi(F1.id);
    await s.tikla(Math.round(g.x + bos.x), Math.round(g.y + bos.y));
    await s.kare(1);
    t.esit([(await hal()).secili, (await cizimi(F1.id)).n], [null, once.n], "araç yokken dolguya tıklamak Fibonacci'yi seçmez, yerinden oynatmaz");

    // Araç seçiliyken dolgudan yeni çizim başlar: kutu ve Fibonacci.
    for (const [tus, tur] of [["k", "kutu"], ["f", "fib"]]) {
      const sayi = (await s.calistir(() => cizim.depo.BTCUSDT.length));
      const n0 = await s.calistir((x, y) => noktaBul(x, y), bos.x, bos.y);
      await s.tus(tus);
      await s.surukle(Math.round(g.x + bos.x), Math.round(g.y + bos.y), Math.round(g.x + bos.x + 60), Math.round(g.y + bos.y + 40));
      await s.kare(2);
      const son = await s.calistir(() => JSON.parse(JSON.stringify(cizim.depo.BTCUSDT.at(-1))));
      t.dogru(son.tur === tur && son.id !== F1.id && (await s.calistir(() => cizim.depo.BTCUSDT.length)) === sayi + 1 &&
        son.n[0].t === n0.t && Math.abs(son.n[0].p - n0.p) < 1e-6, `${tur} aracı Fibonacci'nin içinden yeni çizim başlatır (ilk nokta tıklanan yerde)`);
      t.esit((await cizimi(F1.id)).n, once.n, `${tur} çizilirken Fibonacci yerinden oynamaz`);
      await s.tus("Delete");
      await s.kare(1);
    }
    t.esit(await s.calistir(() => cizim.depo.BTCUSDT.map((x) => x.id)), [F1.id, F2.id], "yeni çizimler silindi");

    // Çizgiden tutulup sürüklenir (YAKINLIK içinde, çizginin 4 px altından): bütün Fibonacci kayar.
    const cizgi = await s.calistir((id) => {
      const c = cizim.depo.BTCUSDT.find((x) => x.id === id), a = cizimStili(c);
      const y = mumSerisi.priceToCoordinate(fibFiyati(c, 0.382, a)), x1 = xHesapla(c.n[0].t), x2 = xHesapla(c.n[1].t);
      for (let x = Math.round(Math.max(x1, x2)) - 2; x > Math.min(x1, x2); x--) if (isabetBul(x, y + 4)?.c.id === id) return { x, y: y + 4 };
      return null;
    }, F1.id);
    t.dogru(!!cizgi, "0,382 çizgisinin 4 px altı Fibonacci'yi tutar");
    await s.surukle(Math.round(g.x + cizgi.x), Math.round(g.y + cizgi.y), Math.round(g.x + cizgi.x), Math.round(g.y + cizgi.y + 30));
    await s.kare(2);
    const kayan = await cizimi(F1.id);
    t.dogru((await hal()).secili === F1.id && kayan.n[0].p < once.n[0].p && kayan.n[1].p < once.n[1].p &&
      Math.abs((once.n[0].p - kayan.n[0].p) - (once.n[1].p - kayan.n[1].p)) < 1e-6, "çizgiden sürüklenen Fibonacci seçilir ve iki noktası birlikte kayar");
    // Etiketten de tutulur.
    t.dogru(await s.calistir((id) => {
      const c = cizim.depo.BTCUSDT.find((x) => x.id === id), a = cizimStili(c);
      const y = mumSerisi.priceToCoordinate(fibFiyati(c, 0.5, a)), x = Math.min(xHesapla(c.n[0].t), xHesapla(c.n[1].t));
      const yazisiz = { ...c, stil: { ...a, seviyeYazi: false, fiyat: false } };
      return [cizim.turler.fib.isabet(c, x + 30, Math.round(y) - 11), cizim.turler.fib.isabet(yazisiz, x + 30, Math.round(y) - 11)];
    }, F1.id).then((r) => r[0] === "govde" && r[1] === null), "seviye etiketinin üstünden de tutulur (etiket yokken aynı yer boştur)");
    // Yerine koy (sonraki kontroller F1'in ilk yerine göre).
    await s.calistir((id, n) => { cizim.depo.BTCUSDT.find((x) => x.id === id).n = n; cizimKaydet(); yenidenCiz(); }, F1.id, once.n);
    await kapat();
  }

  // ─── Pencere: çift tıkla açılır, seçili çizimin stilini düzenler ───────────
  await ac2(F1);
  t.esit(await pencere(), { baslik: "Fibonacci", hedef: "cizim", sekmeler: ["Seviyeler", "Stil", "Etiketler", "Seçenekler"] }, "çift tık ayar penceresini açar (dört sekme)");
  t.esit(await satirlar(), FABRIKA.seviyeler.map((x) => [x.acik, String(x.d), x.renk]), "Seviyeler: her seviyenin satırı (açık, değer, renk), değere göre sıralı");
  t.esit(await s.calistir((P) => [document.querySelector(`${P} .fib-sv-sayi`).textContent, document.querySelector(`${P} [data-fib="tumu"] input`).indeterminate], P), ["7 / 11 açık", true], "başlıkta açık seviye sayısı; 'tümü' kutusu karışık durumda");
  t.esit(await s.calistir((P) => document.querySelector(`${P} [data-fib-satir]:nth-child(6) .fib-sv-fiyat`).textContent, P), trF(fiyati(F1, 0.5)), "satırda seviyenin fiyatı (bağımsız hesapla aynı)");
  t.esit([(await cizimi(F1.id)).stil ?? null, await s.calistir(() => !!document.querySelector("#fib-ayar")?.open)], [null, false], "pencereyi açmak stili değiştirmez; eski pencere açılmaz");
  await s.calistir(() => document.activeElement.blur());
  await s.tus("k");
  t.esit((await hal()).arac, "imlec", "pencere açıkken araç kısayolu çalışmaz");

  // Seviye aç/kapa: yalnızca bu çizim.
  await s.ogeyeTikla(satir(3, "acik"));
  let c1 = await cizimi(F1.id);
  t.esit([c1.stil.seviyeler[3], Object.keys(c1.stil).sort()], [{ d: 0.236, renk: "#6f93c6", acik: false }, Object.keys(FABRIKA).sort()], "seviye kapatılır; ilk değişiklikte stilin tamamı çizime yazılır");
  t.esit([(await cizdir(F1.id)).seviyeler.length, (await cizimi(F2.id)).stil ?? null, await cizdir(F2.id), await varsayilan()], [6, null, F2_ILK, null], "öbür Fibonacci ve varsayılan değişmedi");
  t.esit(await kayitli(F1.id), c1, "değişiklik anında depoya kaydedilir");

  // Değer: virgül de nokta da; yazarken satır zıplamaz, kutudan çıkınca sıralanır.
  await kutuyaYaz(satir(4, "d"), "0,4");
  t.esit((await cizimi(F1.id)).stil.seviyeler[4].d, 0.4, "seviye değeri yazılır (0,4)");
  await s.calistir(() => document.activeElement.select());
  await s.yaz("abc");
  t.esit([(await cizimi(F1.id)).stil.seviyeler[4].d, await s.calistir(() => document.activeElement.closest(".bl-sayi").classList.contains("bl-hatali"))], [0.382, true], "geçersiz değer uygulanmaz (düzenlemeden önceki değere döner), kutu kızarır");
  await s.calistir(() => document.activeElement.select());
  await s.yaz("500");
  t.esit([(await cizimi(F1.id)).stil.seviyeler[4].d, await s.calistir(() => document.activeElement.closest(".bl-sayi").classList.contains("bl-hatali"))], [0.382, true], "sınır dışı değer (500) uygulanmaz");
  await s.calistir(() => document.activeElement.select());
  await s.yaz("1.5");
  t.esit([(await cizimi(F1.id)).stil.seviyeler[4].d, (await satirlar())[4][1], await s.calistir(() => document.activeElement.closest("[data-fib-satir]") === document.querySelectorAll(".fib-pencere [data-fib-satir]")[4])], [1.5, "1.5", true], "noktalı değer uygulanır; yazarken satır yerinde kalır (zıplamaz)");
  {
    const k = await cizdir(F1.id), e = await yleri(F1, [1.5]);
    t.dogru(k.seviyeler.some((c) => Math.abs(c.y1 - e.ys[0]) <= 0.5001), "1,5 seviyesi (uzatma) bağımsız hesaplanan fiyatta çizilir");
  }
  await s.tus("Tab");
  await s.kare(1);
  t.esit([(await satirlar()).map((x) => x[1]), (await cizimi(F1.id)).stil.seviyeler.map((x) => x.d)],
    [["-0.618", "-0.272", "0", "0.236", "0.5", "0.618", "0.786", "1", "1.272", "1.5", "1.618"], [-0.618, -0.272, 0, 0.236, 0.5, 0.618, 0.786, 1, 1.272, 1.5, 1.618]], "kutudan çıkınca satırlar ve kayıt değere göre sıralanır");
  // Odak başka satıra tıklanarak değişirse tık doğru satıra düşer, sıralama tıktan sonra yapılır.
  await kutuyaYaz(satir(0, "d"), "3");
  await s.ogeyeTikla(satir(2, "acik"));
  await s.kare(2);
  c1 = await cizimi(F1.id);
  t.esit([c1.stil.seviyeler.map((x) => x.d), c1.stil.seviyeler.find((x) => x.d === 0).acik, (await satirlar()).at(-1)], [[-0.272, 0, 0.236, 0.5, 0.618, 0.786, 1, 1.272, 1.5, 1.618, 3], false, [false, "3", "#9479cc"]], "değer yazıp başka satırın kutusuna tıklamak: tık o satıra işler (0 kapandı), sonra sıralanır");
  await s.ogeyeTikla(satir(1, "acik"));

  // Renk.
  await renkSec(satir(4, "renk"), "#123456");
  t.esit([(await cizimi(F1.id)).stil.seviyeler[4], !!(await pencere())], [{ d: 0.618, renk: "#123456", acik: true }, true], "seviye rengi renk seçiciyle değişir; Esc yalnızca seçiciyi kapatır");
  t.dogru((await cizdir(F1.id)).seviyeler.some((c) => c.renk === "#123456"), "yeni renk çizimde");

  // Ekle / sil.
  await tik("ekle");
  c1 = await cizimi(F1.id);
  t.esit([c1.stil.seviyeler.length, c1.stil.seviyeler.at(-1).d, c1.stil.seviyeler.at(-1).acik, await s.calistir(() => [document.activeElement.value, document.activeElement.closest("[data-fib-satir]") === document.querySelector(".fib-pencere .fib-sv-liste").lastElementChild])],
    [12, 0.705, true, ["0.705", true]], "Seviye ekle: listede olmayan ilk yaygın seviye (0,705) sona eklenir, değer kutusu odakta");
  await s.calistir(() => document.activeElement.select());
  await s.yaz("0,886");
  await s.tus("Tab");
  await s.kare(1);
  t.esit((await cizimi(F1.id)).stil.seviyeler.map((x) => x.d), [-0.272, 0, 0.236, 0.5, 0.618, 0.786, 0.886, 1, 1.272, 1.5, 1.618, 3], "eklenen seviye değeri yazılıp çıkılınca yerine oturur");
  await s.calistir((sc) => document.querySelector(sc).scrollIntoView({ block: "nearest" }), satir(11, "sil"));
  await s.ogeyeTikla(satir(11, "sil"));
  t.esit([(await cizimi(F1.id)).stil.seviyeler.map((x) => x.d).at(-1), (await satirlar()).length], [1.618, 11], "seviye silinir");

  // Hepsini aç / kapat.
  await tik("tumu");
  t.esit([acikSeviyeler((await cizimi(F1.id)).stil).length, (await cizdir(F1.id)).seviyeler.length, await s.calistir((P) => document.querySelector(`${P} .fib-sv-sayi`).textContent, P)], [11, 11, "11 / 11 açık"], "'Tüm seviyeler': karışıkken hepsini açar");
  await tik("tumu");
  let k = await cizdir(F1.id);
  t.esit([acikSeviyeler((await cizimi(F1.id)).stil).length, k.seviyeler.length, k.dolgular.length, k.yazilar.length, k.trend.length], [0, 0, 0, 0, 1], "ikinci tık hepsini kapatır: yalnızca trend çizgisi kalır");
  o = await ortasi(F1);
  t.dogru(await s.calistir((id) => !!cizim.turler.fib.isabet(cizim.depo.BTCUSDT.find((x) => x.id === id), (xHesapla(cizim.depo.BTCUSDT.find((x) => x.id === id).n[0].t) + xHesapla(cizim.depo.BTCUSDT.find((x) => x.id === id).n[1].t)) / 2, mumSerisi.priceToCoordinate((cizim.depo.BTCUSDT.find((x) => x.id === id).n[0].p + cizim.depo.BTCUSDT.find((x) => x.id === id).n[1].p) / 2)), F1.id), "hiç seviye yokken trend çizgisinden tutulur (iki noktanın ortası)");
  await tik("tumu");

  // ─── Stil sekmesi ──────────────────────────────────────────────────────────
  await sekme("Stil");
  await listedenSec("kalinlik", 3);
  await listedenSec("cizgi", "kesik");
  k = await cizdir(F1.id);
  t.esit([(await cizimi(F1.id)).stil.kalinlik, (await cizimi(F1.id)).stil.cizgi, k.seviyeler.every((c) => c.kalinlik === 3 && c.desen === "6 4" && Math.abs((c.y1 % 1) - 0.5) < 1e-9)], [3, "kesik", true], "kalınlık 3 px ve kesik çizgi: bütün seviye çizgilerinde");
  t.dogru(k.yazilar.every((y, n) => y.y <= k.seviyeler[n].y1 - 3), "kalın çizgide de etiket çizgiye değmez");
  await listedenSec("cizgi", "nokta");
  t.esit((await cizdir(F1.id)).seviyeler[0].desen, "1.5 4", "noktalı çizgi");
  await listedenSec("cizgi", "duz");
  await listedenSec("kalinlik", 1);
  await tik("tekRenk");
  k = await cizdir(F1.id);
  t.esit([(await cizimi(F1.id)).stil.tekRenk, [...new Set(k.seviyeler.map((c) => c.renk))], [...new Set(k.dolgular.map((d) => d.renk))], [...new Set(k.yazilar.map((y) => y.renk))]], [true, ["#7b8aa3"], [rgba("#7b8aa3", 0.08)], ["#7b8aa3"]], "tek renk: çizgi, dolgu ve etiket tek renkte");
  await renkSec(`${P} [data-fib="renk"]:not(.fib-sv-satir *)`, "#aa00ff");
  t.esit([(await cizimi(F1.id)).stil.renk, [...new Set((await cizdir(F1.id)).seviyeler.map((c) => c.renk))], (await cizimi(F1.id)).stil.seviyeler[4].renk], ["#aa00ff", ["#aa00ff"], "#123456"], "tek rengin kendisi değişir; seviyelerin kendi renkleri saklı kalır");
  await tik("tekRenk");
  t.dogru((await cizdir(F1.id)).seviyeler.some((c) => c.renk === "#123456"), "tek renk kapanınca seviyeler kendi rengine döner");
  await tik("dolgu");
  t.esit([(await cizimi(F1.id)).stil.dolgu, (await cizdir(F1.id)).dolgular.length], [false, 0], "dolgu kapatılır");
  await tik("dolgu");
  await s.calistir((P) => document.querySelector(`${P} [data-fib="dolguSaydamlik"]`).focus(), P);
  for (let n = 0; n < 12; n++) await s.tus("ArrowRight");
  k = await cizdir(F1.id);
  t.esit([(await cizimi(F1.id)).stil.dolguSaydamlik, k.dolgular.length, /,0\.2\)$/.test(k.dolgular[0].renk), await s.calistir((P) => document.querySelector(`${P} .fib-yuzde`).textContent, P)], [0.2, 10, true, "%20"], "dolgu opaklığı kaydırıcıyla (%8 → %20)");
  await tik("trend");
  t.esit([(await cizimi(F1.id)).stil.trend, (await cizdir(F1.id)).trend.length], [false, 0], "trend çizgisi kapatılır");
  await tik("trend");
  await renkSec(`${P} [data-fib="trendRenk"]`, "#ff0000");
  t.esit((await cizdir(F1.id)).trend.map((c) => [c.renk, c.desen]), [["#ff0000", "4 4"]], "trend çizgisi açılır, rengi değişir");

  // ─── Etiketler sekmesi ─────────────────────────────────────────────────────
  await sekme("Etiketler");
  const acik1 = () => cizimi(F1.id).then((c) => acikSeviyeler(c.stil));
  const etiketler = async () => (await cizdir(F1.id)).yazilar.map((y) => y.yazi);
  // Birbirine yakın seviyelerde üst üste gelecek etiket yazılmaz; burada hepsi sığıyor mu diye sayı da sınanır.
  const acik = await acik1();
  await tik("fiyat");
  k = await cizdir(F1.id);
  t.dogru(k.yazilar.length >= 6 && k.yazilar.every((y) => /^-?[\d,]+$/.test(y.yazi) && acik.includes(Number(y.yazi.replace(",", ".")))), `fiyat kapalı: etikette yalnızca seviye (${k.yazilar.map((y) => y.yazi)})`);
  await tik("yuzde");
  t.dogru((await etiketler()).includes("%61,8") && (await etiketler()).includes("%50") && (await etiketler()).every((y) => y.startsWith("%")), `yüzde olarak: 0,618 → %61,8 (${await etiketler()})`);
  await tik("seviyeYazi");
  t.esit([(await cizimi(F1.id)).stil.seviyeYazi, await etiketler()], [false, []], "seviye de fiyat da kapalı: etiket yok");
  await tik("fiyat");
  t.dogru((await etiketler()).includes(trF(fiyati(F1, 0.5))) && (await etiketler()).every((y) => /^\d{1,3}(\.\d{3})*,\d\d$/.test(y)), "yalnızca fiyat");
  await tik("seviyeYazi");
  t.dogru((await etiketler()).includes(`%50 (${trF(fiyati(F1, 0.5))})`), "yüzde + fiyat");
  await tik("yuzde");
  await listedenSec("etiketYan", "sag");
  k = await cizdir(F1.id);
  t.dogru(k.yazilar.every((y) => y.hiza === "right" && y.x === k.seviyeler[0].x2 - 4 && y.taban === "bottom"), "konum sağ: etiket çizginin sağ ucunda, üstünde");
  await listedenSec("etiketDikey", "orta");
  k = await cizdir(F1.id);
  t.dogru(k.yazilar.length > 0 && k.yazilar.every((y) => y.taban === "middle" && y.hiza === "left" && y.x === k.seviyeler[0].x2 + 6 && k.seviyeler.some((c) => Math.abs(c.y1 - y.y) <= 0.5)), "çizginin ortası: etiket çizgiyle aynı hizada, çizginin ucunun dışında (çakışmaz)");
  await listedenSec("etiketYan", "sol");
  k = await cizdir(F1.id);
  t.dogru(k.yazilar.every((y) => y.hiza === "right" && y.x === k.seviyeler[0].x1 - 6), "sol + orta: etiket çizginin solunda, dışında");
  // Yakın seviyeler: 0.5 ile 0.51 arası birkaç piksel; üst üste gelecek etiket yazılmaz, çizgisi çizilir.
  await sekme("Seviyeler");
  await tik("ekle");
  await s.calistir(() => document.activeElement.select());
  await s.yaz("0.502");
  await s.tus("Tab");
  k = await cizdir(F1.id);
  t.esit([k.seviyeler.length - k.yazilar.length >= 1, k.yazilar.every((y, n) => n === 0 || Math.abs(y.y - k.yazilar[n - 1].y) >= 11 + 3)], [true, true], "çok yakın seviyelerde etiketler üst üste binmez (sığmayan yazılmaz, çizgisi durur)");
  await s.ogeyeTikla(satir((await satirlar()).findIndex((x) => x[1] === "0.502"), "sil"));
  await sekme("Etiketler");
  await listedenSec("yaziBoyutu", "buyuk");
  t.dogru((await cizdir(F1.id)).yazilar.every((y) => y.font.startsWith("13px")), "yazı boyutu büyük: 13 px");
  await listedenSec("yaziBoyutu", "kucuk");
  t.dogru((await cizdir(F1.id)).yazilar.every((y) => y.font.startsWith("10px")), "yazı boyutu küçük: 10 px");
  await listedenSec("yaziBoyutu", "orta");

  // ─── Seçenekler sekmesi ────────────────────────────────────────────────────
  await sekme("Seçenekler");
  const uclar = async () => { const k = await cizdir(F1.id); return [Math.min(...k.seviyeler.map((c) => c.x1)), Math.max(...k.seviyeler.map((c) => c.x2))]; };
  const [solX, sagX] = await uclar();
  await tik("uzat");
  t.esit([(await cizimi(F1.id)).stil.uzat, await uclar()], [true, [solX, GENISLIK]], "sağa uzat: çizgiler sağ kenara kadar");
  await tik("solaUzat");
  k = await cizdir(F1.id);
  // Sola uzatılmış + etiket solda ve ortada: etiket kenara yaslanır, çizgi etiketin bittiği yerde başlar.
  t.dogru(k.seviyeler.length > 0 && k.yazilar.every((y) => y.x === 6 && y.hiza === "left") && k.seviyeler.every((c, n) => !k.yazilar[n] || c.x1 >= 6 + k.yazilar[n].yazi.length * 6 + 6) && k.seviyeler.every((c) => c.x2 === GENISLIK),
    "sola uzat: etiket sol kenarda, çizgi etiketten sonra başlar (çakışmaz)");
  t.esit(k.dolgular.every((d) => d.x === 0 && d.w === GENISLIK), true, "iki yöne uzatınca dolgu kenardan kenara");
  await tik("uzat");
  await tik("solaUzat");
  t.esit(await uclar(), [solX, sagX], "uzatmalar kapanınca çizgiler iki nokta arasına döner");
  await tik("ters");
  {
    const k = await cizdir(F1.id), d = await acik1(), e = await yleri(F1, d, true);
    const beklenen = [...e.ys].sort((a, b) => a - b), gelen = k.seviyeler.map((c) => c.y1).sort((a, b) => a - b);
    t.dogru((await cizimi(F1.id)).stil.ters === true && gelen.every((y, n) => Math.abs(y - beklenen[n]) <= 0.5001), "ters çevir: seviyeler 0 ilk noktada olacak biçimde yeniden yerleşir (bağımsız hesap)");
    t.esit(await s.calistir((id) => { const c = cizim.depo.BTCUSDT.find((x) => x.id === id); return [fibFiyati(c, 0) === c.n[0].p, fibFiyati(c, 1) === c.n[1].p]; }, F1.id), [true, true], "ters çevirince 0 ilk noktada, 1 ikinci noktada");
  }
  await sekme("Seviyeler");
  t.esit(await s.calistir((P) => [...document.querySelectorAll(`${P} [data-fib-satir]`)].find((el) => el.querySelector('[data-fib="d"] input').value === "0").querySelector(".fib-sv-fiyat").textContent, P), trF(F1.n[0].p), "satırdaki fiyat da ters çevirmeyi izler");

  // Bütün bunlar öbür Fibonacci'yi değiştirmedi.
  t.esit([(await cizimi(F2.id)).stil ?? null, await cizdir(F2.id), await varsayilan()], [null, F2_ILK, null], "öbür Fibonacci hiç değişmedi; varsayılan da");
  await s.ekranGoruntusu(t.cikti("fib-acik-pencere-seviyeler.png"));

  // ─── Esc: pencere kapanır, çizim seçili kalır ──────────────────────────────
  await kapat();
  t.esit([await pencere(), await hal()], [null, { secili: F1.id, arac: "imlec" }], "Esc pencereyi kapatır; çizimin seçimi bozulmaz");
  const F1_STIL = (await cizimi(F1.id)).stil;
  await yenile(s);
  t.esit([(await cizimi(F1.id)).stil, (await cizimi(F2.id)).stil ?? null], [F1_STIL, null], "yenilemede çizimin stili yerinde; öbürü hâlâ stilsiz");

  // Seçili çizim çubuğundaki ayar düğmesi; Tamam kapatır.
  o = await ortasi(F1);
  await s.tikla(o.x, o.y);
  await s.kare(2);
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="ayar"]');
  t.esit((await pencere())?.hedef, "cizim", "çubuktaki ayar düğmesi pencereyi açar");
  await tik("tamam");
  t.esit([await pencere(), (await hal()).secili], [null, F1.id], "Tamam kapatır");

  // ─── Şablonlar ─────────────────────────────────────────────────────────────
  await ac2(F1);
  await tik("sablon");
  t.esit(await menudekiler(), ["Şablon olarak kaydet…", "Varsayılan yap", "Varsayılana dön"], "Şablon menüsü: kayıtlı şablon yok; kaydet, varsayılan yap, varsayılana dön");
  await menuOgesi("Şablon olarak kaydet…");
  await s.yaz("Benim Fib");
  await s.ogeyeTikla(".bl-menu-kaydet");
  t.esit([(await depoOku(s, DEPO.ayar)).sablon.fib, await menudekiler()], [[{ ad: "Benim Fib", stil: F1_STIL }], ["Benim Fib", "Şablon olarak kaydet…", "Varsayılan yap", "Varsayılana dön"]], "şablon adla kaydedilir: stilin tamamı ayar deposunda, menüde listelenir");
  await kapat(); await kapat();
  // Öbür Fibonacci'ye uygula.
  await kapat();
  await ac2(F2);
  await tik("sablon");
  await menuOgesi("Benim Fib");
  t.esit([(await cizimi(F2.id)).stil, await kayitli(F2.id).then((c) => c.stil), (await satirlar()).map((x) => x[1])], [F1_STIL, F1_STIL, F1_STIL.seviyeler.map((x) => String(x.d))], "şablon öbür Fibonacci'ye uygulanır: aynı stil; pencere yeni stille yeniden yazılır");
  {
    const a = await cizdir(F1.id), b = await cizdir(F2.id);
    t.esit([b.seviyeler.map((c) => [c.renk, c.kalinlik, c.desen]), b.trend.map((c) => c.renk), b.dolgular.map((d) => d.renk)], [a.seviyeler.map((c) => [c.renk, c.kalinlik, c.desen]), a.trend.map((c) => c.renk), a.dolgular.map((d) => d.renk)], "iki çizim aynı stille çizilir");
  }
  // Şablon kopyadır: çizimi değiştirmek şablonu değiştirmez.
  await s.ogeyeTikla(satir(1, "acik"));
  t.esit((await depoOku(s, DEPO.ayar)).sablon.fib[0].stil, F1_STIL, "şablon çizimden bağımsız (kopya)");
  // Sil.
  await tik("sablon");
  await s.ogeyeTikla('.bl-menu-sablon[data-ad="Benim Fib"] .bl-menu-sil');
  await s.ogeyeTikla(".bl-menu-soru .bl-evet");
  t.esit([(await depoOku(s, DEPO.ayar)).sablon ?? {}, await menudekiler()], [{}, ["Şablon olarak kaydet…", "Varsayılan yap", "Varsayılana dön"]], "şablon silinir (depodan da)");

  // ─── Varsayılan yap / varsayılana dön ──────────────────────────────────────
  // F3 stilsiz çizilir; F2'nin stili varsayılan yapılınca F3 olduğu gibi kalmalı, yeni çizilen F4 o stille başlamalı.
  await kapat(); await kapat(); await kapat();
  let F3 = await fibCiz(i0 - 110, 0.5, i0 - 95, 0.25);
  await kapat();
  const F3_ILK = await cizdir(F3.id);
  await ac2(F2);
  const F2_STIL = (await cizimi(F2.id)).stil;
  await tik("sablon");
  await menuOgesi("Varsayılan yap");
  t.esit([await varsayilan(), (await bildirimler(s)).some((b) => b.includes("Yeni Fibonacci çizimleri bu stille başlayacak"))], [F2_STIL, true], "Varsayılan yap: stil ayar.stil.fib'e yazılır, bildirilir");
  t.esit([await cizdir(F3.id), (await cizimi(F3.id)).stil], [F3_ILK, FABRIKA], "kendi stili olmayan eski çizim olduğu gibi kalır (o anki görünüşü kendi stili olur)");
  await kapat(); await kapat();
  let F4 = await fibCiz(i0 - 18, 0.3, i0 - 6, 0.55);
  t.esit([F4.stil ?? null, await stil(F4.id)], [null, F2_STIL], "yeni çizilen Fibonacci varsayılan stille başlar");
  await kapat();
  // Varsayılana dön: düzenlenen çizim fabrika ayarına döner; kullanıcının varsayılanına dokunmaz.
  await ac2(F2);
  await tik("sablon");
  await menuOgesi("Varsayılana dön");
  t.esit([(await cizimi(F2.id)).stil, await satirlar(), await varsayilan(), await stil(F4.id)], [FABRIKA, FABRIKA.seviyeler.map((x) => [x.acik, String(x.d), x.renk]), F2_STIL, F2_STIL], "Varsayılana dön: çizim fabrika ayarına döner, pencere yeniden yazılır; kullanıcının varsayılanı durur");
  t.esit(await cizdir(F2.id), F2_ILK, "fabrika ayarına dönen çizim ilk hâliyle aynı çizilir");

  // ─── Hazır şablonlar ───────────────────────────────────────────────────────
  await tik("hazir");
  t.esit(await menudekiler(), ["Klasik", "Altın bölge", "Uzatmalar", "Barbar Denge (0,5)", "Barbar Altın Bölge", "Barbar Pazartesi Aralığı", "Barbar Tam Fib"], "Hazır menüsü: klasik ve Barbarians şablonları");
  await menuOgesi("Altın bölge");
  let c2 = await cizimi(F2.id);
  t.esit([acikSeviyeler(c2.stil), c2.stil.seviyeler.filter((x) => [0.618, 0.705, 0.786].includes(x.d)).map((x) => x.renk), Object.keys(c2.stil).sort()], [[0, 0.5, 0.618, 0.705, 0.786, 1], ["#d99a2b", "#d99a2b", "#d99a2b"], Object.keys(FABRIKA).sort()], "Altın bölge: 0,5–0,786 açık ve vurgulu; stilin tamamını taşır");
  await tik("hazir");
  await menuOgesi("Uzatmalar");
  c2 = await cizimi(F2.id);
  t.esit(acikSeviyeler(c2.stil), [0, 0.382, 0.5, 0.618, 1, 1.272, 1.618, 2, 2.618], "Uzatmalar: 1,272 · 1,618 · 2 · 2,618 açık");
  {
    // Uzatmalar doğru yerde: 1'in üstü ilk noktanın ötesinde (bağımsız hesap).
    const d = [1.272, 1.618, 2, 2.618], e = await yleri(F2, d), k = await cizdir(F2.id);
    const yon = Math.sign(F2.n[0].p - F2.n[1].p);
    t.dogru(e.fiyatlar.every((p) => (p - F2.n[0].p) * yon > 0) && e.ys.every((y) => k.seviyeler.some((c) => Math.abs(c.y1 - y) <= 0.5001)), `1'in üstündeki seviyeler ilk noktanın ötesinde çizilir (${e.fiyatlar.map((p) => p.toFixed(0))})`);
  }
  for (const [ad, beklenen] of [
    ["Barbar Denge (0,5)", [0.5]],
    ["Barbar Altın Bölge", [0, 0.5, 0.618, 0.66, 0.786, 0.886, 1]],
    ["Barbar Pazartesi Aralığı", [-1, -0.5, 0, 0.5, 0.618, 0.786, 0.886, 1, 1.5, 2]],
    ["Barbar Tam Fib", [-0.618, -0.214, -0.114, 0, 0.34, 0.382, 0.5, 0.618, 0.66, 0.786, 0.886, 1, 1.114, 1.214, 1.382, 1.5, 1.618]],
  ]) {
    await tik("hazir");
    await menuOgesi(ad);
    c2 = await cizimi(F2.id);
    t.esit(acikSeviyeler(c2.stil), beklenen, `${ad}: açık seviyeler doğru`);
    t.esit([c2.stil.tekRenk, c2.stil.renk, c2.stil.trendRenk, c2.stil.dolgu, c2.stil.dolguSaydamlik],
      [true, "#ffffff", "#ffffff", false, 0], `${ad}: tüm çizgiler beyaz ve dolgu/opaklık kapalı`);
    t.dogru(c2.stil.seviyeler.every((x) => x.renk === "#ffffff"), `${ad}: bütün seviyeler beyaz`);
  }
  {
    const k = await cizdir(F2.id);
    t.dogru(k.dolgular.length === 0 && k.seviyeler.every((x) => x.renk === "#ffffff") && k.trend[0].renk === "#ffffff",
      "Barbar Tam Fib tuvalde beyaz ve dolgusuz çizilir");
  }
  await tik("hazir");
  await menuOgesi("Klasik");
  t.esit((await cizimi(F2.id)).stil, FABRIKA, "Klasik: fabrika ayarı");
  // 0'ın altı: -0,618 açılınca ikinci noktanın ötesinde.
  await s.ogeyeTikla(satir(0, "acik"));
  {
    const e = await yleri(F2, [-0.618]), k = await cizdir(F2.id), yon = Math.sign(F2.n[1].p - F2.n[0].p);
    t.dogru((e.fiyatlar[0] - F2.n[1].p) * yon > 0 && k.seviyeler.some((c) => Math.abs(c.y1 - e.ys[0]) <= 0.5001 && c.renk === "#9479cc"), "0'ın altındaki seviye (−0,618) ikinci noktanın ötesinde çizilir");
  }
  await tik("sablon");
  t.esit([await menudekiler(), await s.calistir(() => document.querySelectorAll(".bl-acilir .bl-menu-sil").length)], [["Şablon olarak kaydet…", "Varsayılan yap", "Varsayılana dön"], 0], "hazır şablonlar kullanıcı şablonlarının arasında değil: silinemez");
  await kapat(); await kapat();

  // ─── Araç düğmesine çift tık: varsayılan stil ──────────────────────────────
  await kapat();
  t.esit((await hal()).secili, null, "seçim bırakıldı");
  let dugme = await s.kutu('#araclar [data-arac="fib"]');
  await s.ciftTikla(dugme.ox, dugme.oy);
  await s.kare(2);
  t.esit([(await pencere())?.baslik, (await pencere())?.hedef, await s.calistir((P) => !!document.querySelector(`${P} .fib-varsayilan-not`), P)], ["Fibonacci · varsayılan stil", "varsayilan", true], "seçili Fibonacci yokken araç düğmesine çift tık varsayılan stili düzenler; başlık bunu söyler");
  t.esit((await satirlar()).map((x) => x[1]), F2_STIL.seviyeler.map((x) => String(x.d)), "pencerede kullanıcının varsayılanı");
  await sekme("Seçenekler");
  await tik("uzat");
  t.esit([(await varsayilan()).uzat, (await stil(F4.id)).uzat, (await cizdir(F4.id)).seviyeler[0].x2, (await stil(F1.id)).uzat, (await stil(F3.id)).uzat], [true, true, GENISLIK, false, false], "varsayılan değişir; kendi stili olmayan çizim izler, kendi stili olanlar değişmez");
  await tik("sablon");
  t.esit(await menudekiler(), ["Şablon olarak kaydet…", "Varsayılana dön"], "varsayılanı düzenlerken 'Varsayılan yap' yok");
  await menuOgesi("Varsayılana dön");
  t.esit([await varsayilan(), await stil(F4.id)], [FABRIKA, FABRIKA], "Varsayılana dön: varsayılan fabrika ayarına döner; yeni çizimler ve stilsiz çizimler fabrika ayarıyla");
  await kapat(); await kapat();
  t.esit([await pencere(), (await hal()).arac], [null, "imlec"], "pencere kapandı, imlece dönüldü");
  let F5 = await fibCiz(i0 - 130, 0.3, i0 - 118, 0.5);
  t.esit([F5.stil ?? null, await stil(F5.id)], [null, FABRIKA], "varsayılana döndükten sonra yeni Fibonacci fabrika ayarıyla");
  // Seçili Fibonacci varken araç düğmesine çift tık: o çizim.
  t.esit((await hal()).secili, F5.id, "yeni çizim seçili");
  await s.ciftTikla(dugme.ox, dugme.oy);
  await s.kare(2);
  t.esit((await pencere())?.hedef, "cizim", "seçili Fibonacci varken araç düğmesine çift tık onun penceresini açar");
  await sekme("Seçenekler");
  await tik("uzat");
  t.esit([(await cizimi(F5.id)).stil.uzat, (await varsayilan()).uzat], [true, false], "değişiklik seçili çizime işler, varsayılana değil");
  await kapat(); await kapat(); await kapat();

  // ─── Görünüş: açık ve koyu tema ────────────────────────────────────────────
  for (const koyu of [false, true]) {
    const ad = koyu ? "koyu" : "acik";
    await s.tema(koyu);
    await s.kare(4);
    await s.ekranGoruntusu(t.cikti(`fib-${ad}-cizim.png`));
    await ac2(F1);
    for (const sk of ["Seviyeler", "Stil", "Etiketler", "Seçenekler"]) {
      await sekme(sk);
      await s.kare(2);
      await s.ekranGoruntusu(t.cikti(`fib-${ad}-${{ Seviyeler: "seviyeler", Stil: "stil", Etiketler: "etiketler", Seçenekler: "secenekler" }[sk]}.png`));
    }
    if (koyu) {
      const r = await s.calistir((P) => { const el = document.querySelector(P), st = getComputedStyle(el); return [st.backgroundColor, st.color, getComputedStyle(el.querySelector(".fib-sv-fiyat")).color]; }, P);
      t.esit(r, await s.calistir(() => { const o = (v) => { const e = document.createElement("i"); e.style.color = `var(--m-${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; }; return [o("panel"), o("yazi"), o("yazi2")]; }), "koyu tema: panel Masa koyu panel renginde, yazı açık, ikincil yazı --m-yazi2");
      t.dogru((await cizdir(F3.id)).yazilar.every((y) => /^#[0-9a-f]{6}$/.test(y.renk)), "koyu temada etiketler seviye renginde (gri #7b8aa3 iki temada da okunur)");
    }
    await tik("hazir");
    await s.bekle(250);
    await s.ekranGoruntusu(t.cikti(`fib-${ad}-hazir.png`));
    await kapat();
    await tik("sablon");
    await s.bekle(250);
    await s.ekranGoruntusu(t.cikti(`fib-${ad}-sablon.png`));
    await kapat(); await kapat(); await kapat();
  }
  await s.tema(false);
  t.esit(s.hatalar, [], "sayfada hata yok");

  // ─── Üst çubuk hızlı düğmeleri & Sol menü Barbarians araçları ───────────────
  {
    const F6 = await fibCiz(i0 - 110, 0.25, i0 - 95, 0.75);
    t.esit((await hal()).secili, F6.id, "yeni çizilen Fibonacci seçili");
    t.esit(await s.calistir(() => [...document.querySelectorAll("#cizim-ayar .fib-hizli")].map((x) => x.textContent)),
      ["Denge", "Altın", "Pazartesi", "Tam Fib", "Klasik", "Ters", "Uzat"], "üst çubukta hızlı şablon ve seçenek düğmeleri çıkar");
    await s.ogeyeTikla('#cizim-ayar [data-fib-hizli="Barbar Pazartesi Aralığı"]');
    await s.kare(1);
    const f6p = await cizimi(F6.id);
    t.esit([acikSeviyeler(f6p.stil), f6p.stil.tekRenk, f6p.stil.renk, f6p.stil.dolgu],
      [[-1, -0.5, 0, 0.5, 0.618, 0.786, 0.886, 1, 1.5, 2], true, "#ffffff", false], "üst çubukta Pazartesi tek tıkla uygulanır");
    t.esit(await s.calistir(() => document.querySelector('#cizim-ayar [data-fib-hizli="Barbar Pazartesi Aralığı"]').classList.contains("aktif")), true, "aktif şablon düğmesi vurgulanır");
    await s.ogeyeTikla('#cizim-ayar [data-fib-anahtar="uzat"]');
    await s.kare(1);
    t.esit((await cizimi(F6.id)).stil.uzat, true, "Uzat düğmesi sağa uzatmayı açar");
    await s.ogeyeTikla('#cizim-ayar [data-fib-hizli="Klasik"]');
    await s.kare(1);
    await s.tus("Delete");
    await s.kare(1);

    const ok = await s.kutu('[popovertarget="arac-menu-fibonacci"]');
    await s.tikla(ok.ox, ok.oy);
    await s.kare(2);
    await s.ogeyeTikla('#arac-menu-fibonacci [data-arac="fib-barbar-altin"]');
    await s.kare(1);
    t.esit((await hal()).arac, "fib-barbar-altin", "sol menüden Barbar Altın Bölge aracı seçilir");
    const p1 = await yer(s, i0 - 65, 0.7), p2 = await yer(s, i0 - 45, 0.35);
    await s.surukle(p1.x, p1.y, p2.x, p2.y);
    await s.kare(2);
    const yeni = await s.calistir(() => JSON.parse(JSON.stringify(cizim.depo.BTCUSDT.at(-1))));
    t.esit([yeni.tur, acikSeviyeler(yeni.stil), yeni.stil.tekRenk, yeni.stil.renk, yeni.stil.dolgu],
      ["fib", [0, 0.5, 0.618, 0.66, 0.786, 0.886, 1], true, "#ffffff", false], "sol menüden çizilen Barbar Altın doğrudan beyaz ve dolgusuz fib olur");
    await s.tus("Delete");
    await s.kare(1);
    await s.calistir(() => { const g = document.querySelector('#araclar .arac-grup[data-grup="fibonacci"] > .arac'); if (g) aracSec("imlec"); });
  }

  // ─── Eski ortak ayarlı depo ────────────────────────────────────────────────
  // Önceki sürüm: tek ortak ayar (ayar.fib), çizimlerin kendi stili yok. Hepsi bugünkü gibi görünmeli; birini
  // düzenlemek öbürünü değiştirmemeli. Sayfa burada eski <dialog id="fib-ayar"> olmadan açılır: yeni kod ona bağlı değil.
  const S = 14400, T = (n) => SAAT - n * S;
  const ESKI = { seviyeler: [{ d: 0, renk: "#787b86", acik: true }, { d: 0.5, renk: "#4caf50", acik: false }, { d: 0.618, renk: "#112233", acik: true }, { d: 1, renk: "#787b86", acik: true }],
    fiyat: false, dolgu: true, uzat: true, ters: true };
  const E1 = { id: "e1", tur: "fib", n: [{ t: T(70), p: 42000 }, { t: T(50), p: 45500 }] }, E2 = { id: "e2", tur: "fib", n: [{ t: T(35), p: 46000 }, { t: T(20), p: 43500 }] };
  const html = fs.readFileSync(path.join(__dirname, "..", "..", "replay.html"), "utf8").replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="../../">');
  const dialogsuz = html.replace(/<dialog id="fib-ayar"[\s\S]*?<\/dialog>/, "");
  t.dogru(html.includes("<base") && !dialogsuz.includes('id="fib-ayar"') && !dialogsuz.includes("fib-satirlar"), "eski pencerenin HTML'i olmayan sayfa kopyası hazırlandı");
  fs.writeFileSync(t.cikti("replay-fib-dialogsuz.html"), dialogsuz);
  s = await t.sayfa("test/cikti/replay-fib-dialogsuz.html");
  await depoYaz(s, { [DEPO.konum]: replayKonumu(), [DEPO.cizim]: { BTCUSDT: [E1, E2] }, [DEPO.ayar]: { fib: ESKI } });
  await s.yenile();
  await hazirBekle(s);
  t.esit([await varsayilan(), (await depoOku(s, DEPO.ayar)).fib ?? null, await depoOku(s, DEPO.cizim)], [null, ESKI, { BTCUSDT: [E1, E2] }], "açılış depoya dokunmaz (taşıma ilk kayıtta yazılır)");
  t.esit(await s.calistir(() => [JSON.parse(JSON.stringify(ayar.stil.fib)), "fib" in ayar]), [ESKI, false], "eski ortak ayar bellekte yeni yerinde (ayar.stil.fib)");
  const bellekteki = () => s.calistir(() => JSON.parse(JSON.stringify(ayar.stil.fib)));
  for (const c of [E1, E2]) {
    const k = await cizdir(c.id), e = await yleri(c, [0, 0.618, 1], true);
    const gelen = k.seviyeler.map((x) => x.y1).sort((a, b) => a - b), beklenen = [...e.ys].sort((a, b) => a - b);
    t.dogru(k.seviyeler.length === 3 && gelen.every((y, n) => Math.abs(y - beklenen[n]) <= 0.5001) && k.seviyeler.every((x) => x.x2 === GENISLIK), `${c.id}: eski ortak ayarın açık seviyeleri, ters ve sağa uzatılmış (bugünkü gibi)`);
    t.esit([k.seviyeler.map((x) => x.renk), k.yazilar.map((y) => y.yazi), k.dolgular.map((d) => d.renk), k.trend.length], [["#787b86", "#112233", "#787b86"], ["0", "0,618", "1"], [rgba("#112233", 0.08), rgba("#787b86", 0.08)], 1], `${c.id}: renkler, fiyatsız etiket, dolgu, trend çizgisi aynı`);
  }
  await ac2(E1);
  t.esit([(await pencere())?.hedef, await satirlar(), s.hatalar], ["cizim", ESKI.seviyeler.map((x) => [x.acik, String(x.d), x.renk]), []], "eski dialog olmadan pencere açılır: eski ortak ayarın seviyeleri");
  await s.ogeyeTikla(satir(1, "acik"));
  const e1 = await cizimi("e1");
  t.esit([acikSeviyeler(e1.stil), e1.stil.fiyat, e1.stil.uzat, e1.stil.ters, e1.stil.kalinlik, (await cizdir("e1")).seviyeler.length], [[0, 0.5, 0.618, 1], false, true, true, 1, 4], "düzenlenen çizim eski ayarın üstüne kendi stilini alır");
  t.esit([(await cizimi("e2")).stil ?? null, (await cizdir("e2")).seviyeler.length, await bellekteki()], [null, 3, ESKI], "öbür eski çizim ve eski ortak ayar (yeni çizimlerin varsayılanı) aynen");
  await kapat();
  await s.yenile();
  await hazirBekle(s);
  t.esit([(await cizimi("e1")).stil, (await cizimi("e2")).stil ?? null, await bellekteki(), (await cizdir("e2")).seviyeler.length], [e1.stil, null, ESKI, 3], "yenilemede hepsi yerinde");

  // Sağ sütunda (yuvada) açılan pencerenin ✕ düğmesi kapatır (Tur 8'e kadar yuvalı açılışta ✕ hata veriyordu).
  await s.calistir(() => document.querySelector('#araclar [data-arac="fib"]').dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
  t.esit(await s.calistir(() => [!!document.querySelector(".bl-pencere.bl-yuvada"), pencere.acik]), [true, true], "araç düğmesine çift tık ayar penceresini sağ sütunda açar");
  await s.ogeyeTikla(".bl-pencere .bl-pencere-kapat");
  t.esit(await s.calistir(() => [!!document.querySelector(".bl-pencere"), pencere.acik]), [false, false], "yuvadaki pencerenin ✕ düğmesi pencereyi kapatır");
  t.esit(s.hatalar, [], "eski depoyla ve eski dialog olmadan sayfada hata yok");
};
