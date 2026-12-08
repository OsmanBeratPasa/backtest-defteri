"use strict";

// Sabit aralık Market Profile (TPO) çizim aracı (js/cizim/araclar/tpo-araligi.js): düğme ve kısayol, iki tıkla çizme,
// değerler bağımsız hesapla aynı (15m mumlarından elle periyot/satır sayımı), replay'de sızıntı yok (sağ ucu gelecekte
// olan aralık replay saatinde kesilir, mum açıldıkça büyür), ayar değişince yeniden hesap, yenilemede kalıcılık, silme.
const { DEPO, SAAT, replayKonumu, ac, yenile, yer, depoOku, cizimListesi } = require("./_yardimci");

const S4 = 14400;

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  await s.kare(3);
  const i0 = await s.calistir(() => durum.i);
  let saat = SAAT;
  t.esit(await s.calistir(() => [replaySaati(), durum.replay, durum.zd]), [saat, true, "4h"], "sahne: 4h, replay açık, saat 10.01.2024 00:00");

  const liste = () => cizimListesi(s);
  const hal = () => s.calistir(() => ({ secili: cizim.secili, arac: cizim.arac, yapim: !!cizim.yapim }));
  const sonuc = (id) => s.calistir((id) => {
    const o = taSonuc(cizim.depo.BTCUSDT.find((x) => x.id === id)), p = o.profil;
    return { t0: o.t0, t1: o.t1, zd: o.zd, bekliyor: o.bekliyor, hesap: taHesapSayisi,
      p: { periyot: p.periyot, periyotSayisi: p.periyotSayisi, adim: p.adim, toplamTpo: p.toplamTpo, tpo: [...p.tpo], taban: p.taban, poc: p.poc, vah: p.vah, val: p.val, ibYuksek: p.ibYuksek, ibDusuk: p.ibDusuk } };
  }, id);
  const hazir = (id) => s.bekleKosul((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id);
    if (!c) return false;
    const o = taSonuc(c);
    return !o.bekliyor && o.zd === "15m";
  }, { ad: "15m verisiyle TPO", sure: 20000 }, id);
  // Bağımsız hesap: 15m mumlarından açılışı ≥ t0, açılışı < t1 ve kapanışı ≤ kesim olanlar elle süzülür; periyot başına
  // yüksek/düşük; adım aralık/satır yuvarlak sayıya; her periyot değdiği satırlara bir TPO bırakır.
  const bagimsiz = (t0, t1, kesim, periyot = 1800, satirHedefi = 30) => s.calistir((t0, t1, kesim, periyot, satirHedefi) => {
    const m = window.VERI.BTCUSDT_15m, per = new Map();
    for (const x of m) {
      if (x[0] < t0 || x[0] >= t1 || x[0] + 900 > kesim) continue;
      const k = Math.floor((x[0] - t0) / periyot), q = per.get(k) || { y: -Infinity, d: Infinity };
      q.y = Math.max(q.y, x[2]); q.d = Math.min(q.d, x[3]); per.set(k, q);
    }
    let hi = -Infinity, lo = Infinity;
    for (const q of per.values()) { hi = Math.max(hi, q.y); lo = Math.min(lo, q.d); }
    const adim = mpYuvarlakAdim((hi - lo) / satirHedefi), sayac = new Map();
    for (const q of per.values()) for (let i = Math.floor(q.d / adim + 1e-9); i <= Math.floor(q.y / adim + 1e-9); i++) sayac.set(i, (sayac.get(i) || 0) + 1);
    const alt = Math.min(...sayac.keys()), ust = Math.max(...sayac.keys()), tpo = [];
    for (let i = alt; i <= ust; i++) tpo.push(sayac.get(i) || 0);
    return { periyotSayisi: per.size, adim, taban: alt * adim, tpo, toplamTpo: tpo.reduce((a, b) => a + b, 0) };
  }, t0, t1, kesim, periyot, satirHedefi);
  const ayni = async (id, ad, periyot, kesim = saat) => {
    const d = await sonuc(id), b = await bagimsiz(d.t0, d.t1, kesim, periyot);
    t.esit([d.p.periyotSayisi, d.p.adim, d.p.taban, d.p.tpo, d.p.toplamTpo], [b.periyotSayisi, b.adim, b.taban, b.tpo, b.toplamTpo], `${ad}: periyot, adım, satır başına TPO bağımsız hesapla aynı`);
    t.dogru(d.p.val <= d.p.poc && d.p.poc <= d.p.vah, `${ad}: VAL ≤ POC ≤ VAH`);
    return d;
  };

  // ─── Düğme ve kısayol ──────────────────────────────────────────────────────
  t.esit(await s.calistir(() => { const b = document.querySelector('#arac-menu-olcum [data-arac="tpo-araligi"]'); return [b.dataset.ipucu, b.querySelector(".arac-satir-tus")?.textContent, b.getAttribute("aria-keyshortcuts"), !!b.querySelector("svg")]; }),
    ["Market profile (sabit aralık)", "U", "U", true], "Ölçüm ve hacim menüsünde satırı: ad, kısayol U, simge");
  await s.tus("U");
  t.esit((await hal()).arac, "tpo-araligi", "U kısayolu aracı seçer");

  // ─── İki tıkla çizme (geçmişte bir aralık) ─────────────────────────────────
  let a = await yer(s, i0 - 60, 0.3), b = await yer(s, i0 - 45, 0.6);
  await s.tikla(a.x, a.y);
  t.esit((await hal()).yapim, true, "ilk tık: çizim başladı");
  await s.tikla(b.x, b.y);
  await s.kare(2);
  let l = await liste();
  const T1 = l[0];
  t.esit([l.length, T1.tur, T1.n.map((n) => n.t), T1.sure], [1, "tpo-araligi", [a.t, b.t], S4], "iki tıkla çizildi: iki mumun zamanı, sağdaki mumun süresi (4h)");
  t.esit([(await hal()).secili, (await hal()).arac], [T1.id, "imlec"], "çizim seçili, imlece dönüldü");
  t.esit((await depoOku(s, DEPO.cizim)).BTCUSDT, l, "depoya kaydedildi");
  await hazir(T1.id);
  let d = await ayni(T1.id, "iki tıkla", 1800);
  t.esit([d.t0, d.t1, d.zd, d.p.periyot, d.p.periyotSayisi], [a.t, b.t + S4, "15m", 1800, 16 * 8], "aralık 16 mum = 128 periyot (30m), 15m mumlarından");
  t.dogru(d.p.ibYuksek != null && d.p.ibDusuk <= d.p.ibYuksek, "IB (ilk saat) var");

  // Çizim hata vermeden çiziliyor; eksen etiketleri seçiliyken üç tane.
  t.esit(await s.calistir((id) => {
    const c = cizim.depo.BTCUSDT.find((x) => x.id === id), say = { rect: 0, cizgi: 0 };
    const ctx = new Proxy({}, { get: (o, ad) => (ad in o ? o[ad] : ad === "fillRect" ? () => say.rect++ : ad === "lineTo" ? () => say.cizgi++ : ad === "measureText" ? () => ({ width: 40 }) : () => {}), set: (o, ad, v) => { o[ad] = v; return true; } });
    cizim.turler["tpo-araligi"].ciz(ctx, c, { width: 1500, height: 900 }, true, cizimStili(c));
    return [say.rect > 10, say.cizgi >= 3, (cizim.turler["tpo-araligi"].eksen(c) || []).length];
  }, T1.id), [true, true, 3], "çizim: TPO kutuları, POC/VAH/VAL çizgileri; seçiliyken eksende üç etiket");

  // ─── Ayar: periyot 1h ──────────────────────────────────────────────────────
  await s.calistir((id) => stilYaz(cizim.depo.BTCUSDT.find((x) => x.id === id), { periyot: 3600 }), T1.id);
  await s.kare(2);
  await s.bekleKosul((id) => taSonuc(cizim.depo.BTCUSDT.find((x) => x.id === id)).zd === "1h", { ad: "1h kaynağı", sure: 20000 }, T1.id);
  d = await sonuc(T1.id);
  t.esit([d.p.periyot, d.p.periyotSayisi, d.zd], [3600, 64, "1h"], "periyot 1h: 64 periyot, kaynak 1h mumları");
  await s.calistir((id) => stilYaz(cizim.depo.BTCUSDT.find((x) => x.id === id), { periyot: 1800 }), T1.id);
  await hazir(T1.id);

  // ─── Replay sızıntısı: sağ ucu gelecekte olan aralık ───────────────────────
  await s.tus("Escape");
  await s.tus("U");
  a = await yer(s, i0 - 3, 0.4);
  await s.tikla(a.x, a.y);
  // İkinci uç geleceğe: son açılmış mumun sağına (boş alan) tıklanır.
  const sag = await s.calistir(() => { const r = document.querySelector("#grafik").getBoundingClientRect(); return { x: r.left + diziX(durum.i + 4), y: r.top + 300 }; });
  await s.tikla(sag.x, sag.y);
  await s.kare(2);
  l = await liste();
  const T2 = l[1];
  t.dogru(T2 && T2.n[1].t > saat, "ikinci çizimin sağ ucu replay saatinden sonra");
  await hazir(T2.id);
  let d2 = await ayni(T2.id, "gelecek kesik", 1800, saat);
  const once = d2.p.toplamTpo;
  // Gelecekteki 15m mumlarını bozmak sonucu değiştirmemeli.
  const bozuk = await s.calistir((id, saat) => {
    const m = window.VERI.BTCUSDT_15m, j = m.findIndex((x) => x[0] >= saat), yedek = m.slice(j, j + 40).map((x) => x.slice());
    for (let k = j; k < j + 40; k++) { m[k][2] = 999999; m[k][3] = 1; }
    taBellek.clear();
    const p = taSonuc(cizim.depo.BTCUSDT.find((x) => x.id === id)).profil;
    yedek.forEach((x, k) => (m[j + k] = x));
    taBellek.clear();
    return [p.toplamTpo, p.yuksek < 999999, p.dusuk > 1];
  }, T2.id, saat);
  t.esit(bozuk, [once, true, true], "replay saatinden sonraki mumlar bozulsa da profil aynı (gelecek görünmez)");
  await s.tus("ArrowRight");
  await s.kare(3);
  saat += S4;
  d2 = await ayni(T2.id, "bir mum sonra", 1800, saat);
  t.dogru(d2.p.periyotSayisi > 0 && d2.p.toplamTpo >= once, "sonraki mum açılınca profil büyüdü");

  // ─── Yenileme ve silme ─────────────────────────────────────────────────────
  await yenile(s);
  await s.kare(3);
  l = await liste();
  t.esit(l.map((x) => [x.tur, x.sure]), [["tpo-araligi", S4], ["tpo-araligi", S4]], "yenilemede iki çizim yerinde");
  await s.calistir((id) => { cizim.secili = id; }, T1.id);
  await s.tus("Delete");
  await s.kare(2);
  t.esit((await liste()).map((x) => x.id), [T2.id], "Delete ile silindi");
};

module.exports.zamanAsimi = 120000;
