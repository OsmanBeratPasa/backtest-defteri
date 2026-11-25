"use strict";

// Ölçüm aracı (js/cizim/araclar/olcum.js): saf hesapların elle hesaplanmış örneklerle karşılaştırılması,
// araç çubuğu ve M kısayolu, fareyle oluşturma (yükselen ve düşen), renkler (--m-kazanc / --m-zarar),
// zaman dilimi değişince mum sayısının yeniden hesaplanması, tutamaklar ve taşıma, kalıcılık, silme,
// replay'de geleceği gizleme.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { DEPO, replayKonumu, ac, yenile, veriBekle, yer, nokta, fiyat, zamanIndeksi, cizimListesi } = require("./_yardimci");

// Saf hesapları tarayıcısız çalıştırmak için en küçük ortak arayüz sarmalayıcısı.
function safOlcumBaglami(kok) {
  const fiyatBicimi = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const kapsam = vm.createContext({
    console,
    Intl,
    YAZI_TIPI: "sans-serif",
    ZD: { "15m": 900, "1h": 3600, "4h": 14400, "1D": 86400 },
    fiyatBicimle: (p) => fiyatBicimi.format(p),
    cizim: { turEkle() {} },
    modulHazir() {},
  });
  vm.runInContext(fs.readFileSync(path.join(kok, "js/cizim/araclar/olcum.js"), "utf8"), kapsam, {
    filename: "js/cizim/araclar/olcum.js",
  });
  return kapsam;
}

module.exports = async (t) => {
  // ─── 1. Saf hesaplar (tarayıcısız, elle hesaplanmış örneklerle) ────────────
  const saf = safOlcumBaglami(t.kok);

  // Yükselen: 40.000 → 42.500 (+2.500,00 / +%6,25), 4sa (16 adet 15m mumu)
  t.esit(saf.olcumFiyatFarki(40000, 42500), 2500, "saf: yükselen fiyat farkı");
  t.yakin(saf.olcumYuzde(40000, 42500), 6.25, 1e-9, "saf: yükselen yüzde");
  t.esit(saf.olcumFarkMetni(2500), "+2.500,00", "saf: yükselen fark metni (Türkçe biçim)");
  t.esit(saf.olcumYuzdeMetni(6.25), "+%6,25", "saf: yükselen yüzde metni (Türkçe biçim)");

  // Düşen: 50.000 → 46.250 (−3.750,00 / −%7,50)
  t.esit(saf.olcumFiyatFarki(50000, 46250), -3750, "saf: düşen fiyat farkı");
  t.yakin(saf.olcumYuzde(50000, 46250), -7.5, 1e-9, "saf: düşen yüzde");
  t.esit(saf.olcumFarkMetni(-3750), "\u22123.750,00", "saf: düşen fark metni (Unicode eksi)");
  t.esit(saf.olcumYuzdeMetni(-7.5), "\u2212%7,50", "saf: düşen yüzde metni (Unicode eksi)");

  // Sıfır fark
  t.esit(saf.olcumFiyatFarki(45000, 45000), 0, "saf: sıfır fiyat farkı");
  t.esit(saf.olcumYuzde(45000, 45000), 0, "saf: sıfır yüzde");
  t.esit(saf.olcumFarkMetni(0), "0,00", "saf: sıfır fark metni işaretsiz");
  t.esit(saf.olcumYuzdeMetni(0), "%0,00", "saf: sıfır yüzde metni işaretsiz");

  // 15m, 1h, 4h'de mum sayısı ve ters zaman sırası
  t.esit(saf.olcumMumSayisi(1000, 1000 + 2700, 900), 3, "saf: 45dk = 15m'de 3 mum");
  t.esit(saf.olcumMumSayisi(0, 14400, "15m"), 16, "saf: 4sa = 15m'de 16 mum");
  t.esit(saf.olcumMumSayisi(0, 14400, "1h"), 4, "saf: 4sa = 1h'de 4 mum");
  t.esit(saf.olcumMumSayisi(0, 14400, "4h"), 1, "saf: 4sa = 4h'de 1 mum");
  t.esit(saf.olcumMumSayisi(10800, 0, "15m"), 12, "saf: ters zaman sırasında 15m'de 12 mum");
  t.esit(saf.olcumMumSayisi(5000, 5000, "15m"), 0, "saf: aynı zamanda 0 mum");
  // Veri boşluğu: 15m'de 0, 900, [boşluk: 1800, 2700 yok], 3600, 4500 açılışlı dört mum → 0 ile 4500 arası 3 mum
  // (zaman farkı ÷ süre 5 derdi). diziBul zaman → dizi indeksi.
  const boslukluDizi = (tt) => ({ 0: 0, 900: 1, 3600: 2, 4500: 3 })[tt];
  t.esit(saf.olcumMumSayisi(0, 4500, 900, boslukluDizi), 3, "saf: veri boşluğunda mum sayısı dizi indeksi farkı (3, 5 değil)");
  t.esit(saf.olcumMumSayisi(4500, 0, 900, boslukluDizi), 3, "saf: boşlukta ters sıra da 3 mum");
  t.esit(saf.olcumMumSayisi(0, 4500, 900, () => NaN), 5, "saf: diziBul sonlu değer vermezse zaman farkı ÷ süre");

  // Süre metni
  t.esit(saf.olcumSureMetni(0), "0dk", "saf: 0 sn süre");
  t.esit(saf.olcumSureMetni(45 * 60), "45dk", "saf: 45dk");
  t.esit(saf.olcumSureMetni(3600), "1sa", "saf: 1sa");
  t.esit(saf.olcumSureMetni(5400), "1sa 30dk", "saf: 1sa 30dk");
  t.esit(saf.olcumSureMetni(86400), "1g", "saf: 1g");
  t.esit(saf.olcumSureMetni((3 * 24 + 4) * 3600), "3g 4sa", "saf: 3g 4sa");
  t.esit(saf.olcumSureMetni((2 * 24 * 60 + 5 * 60 + 15) * 60), "2g 5sa 15dk", "saf: 2g 5sa 15dk");
  t.esit(saf.olcumSureMetni(-2700), "45dk", "saf: negatif saniye mutlak değer");

  // Toplu hesap
  const hYuksel = saf.olcumHesapla({ t: 0, p: 40000 }, { t: 14400, p: 42500 }, 900);
  t.esit([hYuksel.yukselis, hYuksel.satir1, hYuksel.satir2],
    [true, "+2.500,00 (+%6,25)", "16 mum · 4sa"], "saf: olcumHesapla yükselen tam çıktı");
  const hDus = saf.olcumHesapla({ t: (3 * 24 + 4) * 3600, p: 50000 }, { t: 0, p: 46250 }, 14400);
  t.esit([hDus.yukselis, hDus.satir1, hDus.satir2],
    [false, "\u22123.750,00 (\u2212%7,50)", "19 mum · 3g 4sa"], "saf: olcumHesapla düşen tam çıktı");

  // ─── 2. Tarayıcı sahnesi ───────────────────────────────────────────────────
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);

  const liste = () => cizimListesi(s);
  const bul = async (id) => (await liste()).find((c) => c.id === id);
  const hal = () => s.calistir(() => ({
    arac: cizim.arac, secili: cizim.secili, yapim: !!cizim.yapim, surukle: !!cizim.surukle,
  }));
  const yakin = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  const noktaEsit = (n, b) => !!n && n.t === b.t && yakin(n.p, b.p);
  const noktalarEsit = (n, b) => n.length === b.length && n.every((x, k) => noktaEsit(x, b[k]));
  const noktaYeri = async (n) => nokta(s, await zamanIndeksi(s, n.t), n.p);
  const ortasi = async (c) => {
    const p0 = await noktaYeri(c.n[0]), p1 = await noktaYeri(c.n[1]);
    return { x: Math.round((p0.x + p1.x) / 2), y: Math.round((p0.y + p1.y) / 2) };
  };

  // Sahte tuval üzerinden ölçüm çiziminin gerçekte çizdiği renk ve metinleri yakalar.
  const cizdir = (id, secili = false) => s.calistir((id, secili) => {
    const c = cizim.depo[durum.parite].find((x) => x.id === id);
    const k = { dolgular: [], kenarlar: [], yazilar: [] };
    const o = { strokeStyle: null, fillStyle: null, lineWidth: 1, font: "", textAlign: "left", textBaseline: "alphabetic" };
    const ctx = new Proxy(o, {
      get(o, ad) {
        if (ad in o) return o[ad];
        if (ad === "fill") return () => { k.dolgular.push({ renk: o.fillStyle }); };
        if (ad === "fillRect") return (x, y, w, h) => { k.dolgular.push({ renk: o.fillStyle, x, y, w, h }); };
        if (ad === "strokeRect") return (x, y, w, h) => { k.kenarlar.push({ renk: o.strokeStyle, kalinlik: o.lineWidth, x, y, w, h }); };
        if (ad === "fillText") return (yazi, x, y) => { k.yazilar.push({ yazi, x, y, renk: o.fillStyle }); };
        if (ad === "measureText") return (m) => ({ width: m.length * 6 });
        return () => {};
      },
      set(o, ad, v) { o[ad] = v; return true; },
    });
    const g = document.querySelector("#grafik");
    cizim.turler.olcum.ciz(ctx, c, { width: grafik.timeScale().width(), height: g.clientHeight }, secili, cizimStili(c));
    return {
      kutu: k,
      kazanc: masaRengi("kazanc"),
      zarar: masaRengi("zarar"),
      hesap: olcumHesapla(c.n[0], c.n[1], ZD[durum.zd]),
    };
  }, id, secili);

  // ─── Araç çubuğu ve M kısayolu ─────────────────────────────────────────────
  t.esit(await s.calistir(() => {
    const b = document.querySelector('#araclar [data-arac="olcum"]');
    return b ? [b.dataset.ipucu, b.dataset.tus, !!b.querySelector("svg"), b.disabled] : null;
  }), ["Ölçüm", "M", true, false], "araç çubuğunda Ölçüm düğmesi (tus: M)");
  t.dogru(await s.calistir(() => [...document.querySelectorAll("#kisayollar > div")]
    .some((d) => d.querySelector("kbd")?.textContent === "M" && d.querySelector("span")?.textContent === "Ölçüm")),
    "yardımdaki kısayol listesinde M — Ölçüm var");

  await s.tus("m");
  t.esit((await hal()).arac, "olcum", "M tuşu ölçüm aracını seçer");
  await s.tus("Escape");
  t.esit((await hal()).arac, "imlec", "Esc imlece döner");

  // ─── Fareyle oluşturma: yükselen (tık-tık) ve düşen (sürükle-bırak) ────────
  await s.tus("m");
  let a = await yer(s, i0 - 120, 0.65);
  let b = await yer(s, i0 - 100, 0.35);
  await s.tikla(a.x, a.y);
  t.esit([(await hal()).yapim, (await liste()).length], [true, 0], "ilk tık: yapım aşamasında, henüz kaydedilmedi");
  await s.tikla(b.x, b.y);
  let l = await liste();
  const M1 = l.at(-1);
  t.dogru(l.length === 1 && M1.tur === "olcum" && noktalarEsit(M1.n, [a, b]), "iki tıkla yükselen ölçüm oluşur");
  t.esit([(await hal()).arac, (await hal()).secili], ["imlec", M1.id], "oluşturduktan sonra imlece döner ve seçili olur");
  t.esit(await s.calistir(() => document.querySelector("#cizim-ayar .cubuk-ad")?.textContent.trim()), "Ölçüm", "seçili çizim çubuğunda Ölçüm yazar");

  let c1 = await cizdir(M1.id, true);
  t.dogru(c1.hesap.yukselis && c1.kutu.dolgular.some((d) => d.renk === c1.kazanc), "yükselen ölçümde etiket rengi --m-kazanc");
  t.esit(c1.kutu.yazilar.map((y) => y.yazi), [c1.hesap.satir1, c1.hesap.satir2], "yükselen ölçüm etiket metinleri hesapla aynı");

  // Düşen ölçüm: araç düğmesine tıkla + sürükle-bırak
  await s.ogeyeTikla('#araclar [data-arac="olcum"]');
  t.esit((await hal()).arac, "olcum", "araç düğmesi ölçümü seçer");
  let c = await yer(s, i0 - 70, 0.25);
  let d = await yer(s, i0 - 50, 0.55);
  await s.surukle(c.x, c.y, d.x, d.y);
  l = await liste();
  const M2 = l.at(-1);
  t.dogru(l.length === 2 && M2.tur === "olcum" && noktalarEsit(M2.n, [c, d]), "sürükle-bırakla düşen ölçüm oluşur");
  let c2 = await cizdir(M2.id, true);
  t.dogru(!c2.hesap.yukselis && c2.kutu.dolgular.some((x) => x.renk === c2.zarar), "düşen ölçümde etiket rengi --m-zarar");
  t.dogru(c2.hesap.satir1.startsWith("\u2212"), "düşen ölçüm fark metni eksi işaretli");

  // ─── Zaman dilimi değişince mum sayısı yeniden hesaplanır ───────────────────
  const sureOnce = c1.hesap.sure;
  const mumOnce = c1.hesap.mum;
  await s.ogeyeTikla('#zd-secici input[value="15m"]');
  await veriBekle(s, "BTCUSDT", "15m");
  await s.calistir((t0, t1) => {
    document.activeElement.blur();
    const j0 = Math.floor(zamandanDizi(t0)), j1 = Math.ceil(zamandanDizi(t1));
    gorunumuKur(j0 - 20, j1 + 20);
  }, M1.n[0].t, M1.n[1].t);
  await s.kare(3);
  const c1_15m = await cizdir(M1.id, false);
  const beklenenMum15m = Math.round(Math.abs(M1.n[1].t - M1.n[0].t) / 900);
  t.esit([c1_15m.hesap.mum, c1_15m.hesap.sure, mumOnce * 16], [beklenenMum15m, sureOnce, beklenenMum15m],
    "15m'de mum sayısı 16 katına çıkar ve yeniden hesaplanır; süre metni aynı kalır");
  t.esit(c1_15m.kutu.yazilar[1].yazi, `${beklenenMum15m.toLocaleString("tr-TR")} mum · ${sureOnce}`,
    "15m'de çizilen etiket metni güncel mum sayısını gösterir");

  await s.ogeyeTikla('#zd-secici input[value="4h"]');
  await veriBekle(s, "BTCUSDT", "4h");
  await s.calistir(() => document.activeElement.blur());

  // ─── Tutamaklar ve taşıma ──────────────────────────────────────────────────
  t.esit(await s.calistir((id) => {
    const x = cizim.depo[durum.parite].find((v) => v.id === id);
    return cizim.turler.olcum.tutamaklar(x).map((h) => ({ ti: h.ti, pi: h.pi, t: h.t, p: h.p }));
  }, M1.id), [
    { ti: 0, pi: 0, t: M1.n[0].t, p: M1.n[0].p },
    { ti: 1, pi: 1, t: M1.n[1].t, p: M1.n[1].p },
  ], "tutamaklar iki köşededir");

  // Köşe tutamağını ilk noktanın altına çek → renk --m-zarar'a döner
  const p1 = await noktaYeri(M1.n[1]);
  const altHedef = await yer(s, i0 - 95, 0.80);
  await s.surukle(p1.x, p1.y, altHedef.x, altHedef.y);
  let guncel1 = await bul(M1.id);
  t.dogru(noktalarEsit(guncel1.n, [M1.n[0], altHedef]), "köşe tutamağı yalnızca o köşeyi taşır");
  const c1Ters = await cizdir(M1.id, true);
  t.dogru(!c1Ters.hesap.yukselis && c1Ters.kutu.dolgular.some((x) => x.renk === c1Ters.zarar),
    "ikinci köşe ilk köşenin altına çekilince renk --m-zarar olur");

  // Gövdeden taşıma: her iki nokta aynı mum ve fiyat farkı kadar kayar
  const o2 = await ortasi(M2);
  const dp = (await fiyat(s, o2.y + 30)) - (await fiyat(s, o2.y));
  const mumW = await s.calistir(() => diziX(durum.i) - diziX(durum.i - 1));
  await s.surukle(o2.x, o2.y, Math.round(o2.x - 4 * mumW), o2.y + 30);
  const guncel2 = await bul(M2.id);
  const kaymisBeklenen = await s.calistir((n, dp) => n.map((k) => {
    const idx = durum.mumlar.findIndex((m) => m[0] === k.t);
    return { t: durum.mumlar[idx - 4][0], p: k.p + dp };
  }), M2.n, dp);
  t.dogru(noktalarEsit(guncel2.n, kaymisBeklenen), "gövdeden sürükleme iki köşeyi birlikte taşır");

  // ─── Kalıcılık ─────────────────────────────────────────────────────────────
  const onceki = await liste();
  await yenile(s);
  t.esit(await liste(), onceki, "yenilemede ölçümler depoda aynen korunur");
  const o1Yeniden = await ortasi(await bul(M1.id));
  await s.tikla(o1Yeniden.x, o1Yeniden.y);
  t.esit((await hal()).secili, M1.id, "yenilemeden sonra ölçüm tıklanıp seçilir");

  // ─── Silme ─────────────────────────────────────────────────────────────────
  await s.tus("Delete");
  t.esit((await liste()).map((x) => x.id), [M2.id], "Delete seçili ölçümü siler");
  const o2Yeniden = await ortasi(await bul(M2.id));
  await s.sagTikla(o2Yeniden.x, o2Yeniden.y);
  t.esit(await liste(), [], "sağ tık altındaki ölçümü siler");

  // ─── Geleceği gösterme (replay sızıntısı yok) ──────────────────────────────
  await s.tus("m");
  const e1 = await yer(s, i0 - 80, 0.60);
  const e2 = await yer(s, i0 - 65, 0.40);
  await s.tikla(e1.x, e1.y);
  await s.tikla(e2.x, e2.y);
  const M3 = (await liste()).at(-1);
  t.esit((await cizdir(M3.id)).hesap.mum, 15, "geçmişteki ölçüm: 15 mum (dizi indeksi farkı)");

  // Veri boşluğu (geçmişte): durum.i − 50'den eski mumların zamanı 3 mum geri kaydırılır, araya 3 mumluk boşluk
  // girer. Boşluğun iki yanındaki 4 mumluk ölçüm 4 mum gösterir (zaman farkı ÷ süre 7 derdi). Sonra geri alınır.
  const bosluk = await s.calistir(() => {
    const m = durum.mumlar, sure = ZD[durum.zd], k = durum.i - 50;
    for (let j = 0; j <= k; j++) m[j][0] -= 3 * sure;
    const n0 = { t: m[k - 1][0], p: m[k - 1][4] }, n1 = { t: m[k + 3][0], p: m[k + 3][4] };
    const o = olcumHesapla(n0, n1, sure);
    for (let j = 0; j <= k; j++) m[j][0] += 3 * sure;
    return { mum: o.mum, zamanla: Math.round((n1.t - n0.t) / sure) };
  });
  t.esit(bosluk, { mum: 4, zamanla: 7 }, "veri boşluğunda mum sayısı dizi indeksi farkından (4), zaman farkı ÷ süre değil (7)");

  // Gelecek sızıntısı yok: ölçümün ucu açılmış son mumdan sonraya (geleceğe) uzanınca, mum sayısı gelecekteki
  // mumların zaman damgalarına bakmaz. Gelecekteki bütün mumlar 5 mum ileri kaydırılsa (boşluk) da sonuç aynı.
  const sizinti = await s.calistir(() => {
    const m = durum.mumlar, sure = ZD[durum.zd], i = durum.i;
    const n0 = { t: m[i - 10][0], p: m[i - 10][4] }, n1 = { t: m[i][0] + 20 * sure, p: m[i][4] };
    const once = olcumHesapla(n0, n1, sure);
    for (let j = i + 1; j < m.length; j++) m[j][0] += 5 * sure;
    const sonra = olcumHesapla(n0, n1, sure);
    const hamDizi = Math.round(Math.abs(zamandanDizi(n1.t) - zamandanDizi(n0.t)));
    for (let j = i + 1; j < m.length; j++) m[j][0] -= 5 * sure;
    return { once: once.mum, sonra: sonra.mum, hamDizi };
  });
  t.esit([sizinti.once, sizinti.sonra], [30, 30], "geleceğe uzanan ölçüm: 10 + 20 = 30 mum, gelecekteki zaman damgaları değişse de aynı");
  t.esit(sizinti.hamDizi, 25, "sınama anlamlı: gelecek kaydırılınca ham zamandanDizi farkı değişirdi (25)");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
