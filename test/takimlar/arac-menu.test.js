"use strict";

// Tur 45 (TradingView taramasından): kategorili araç sütunu ve yeni araçlar.
//   Menüler     okla açılır (gerçek tıklama), sütunun sağında ve ekranın içinde durur; başka okla, dışarı tıklayınca ve Esc
//               ile kapanır; klavyeyle gezilir (↑ ↓ Home End, Enter seçer). Kategori son seçilen aracı gösterir ve hatırlar.
//   Silgi       tıklanan çizimi siler (sürüklemek silmez; kilitli çizim silinmez); araç seçili kalır, Esc imlece döner.
//   Çizim modunda kal  çizim bitince araç seçili kalır (Long/Short hariç); ayar kalıcıdır.
//   Yeni araçlar  her biri menüden seçilip gerçek tıklamalarla çizilir, tıklanınca seçilir, Delete ile silinir.
//   Zaman ekseni  dikey ve artı çizgi zamanını eksende gösterir (kör modda tarihsiz); gizlenince etiket de gider.
//   Regresyon   yalnız açılmış mumlarla hesaplanır (gelecek sızmaz), bağımsız en küçük kareler hesabıyla aynı.
//   Masa        TradingView'e yakın koyu/açık palet ve 48 px araç sütunu, 4 px aralar.
const {
  DEPO, replayKonumu, ac, yenile, depoOku, yer, nokta, cizimListesi, bildirimler,
} = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  await s.tema(true);
  await s.kare(3);
  const i0 = await s.calistir(() => durum.i);
  const g = await s.kutu("#grafik");

  const liste = () => cizimListesi(s);
  const hal = () => s.calistir(() => ({ arac: cizim.arac, secili: cizim.secili, yapim: !!cizim.yapim, imlec: document.querySelector("#grafik").style.cursor }));
  const acikMenu = () => s.calistir(() => [...document.querySelectorAll("#araclar .arac-menu")].filter((m) => m.matches(":popover-open")).map((m) => m.id));
  const grupAraci = (grup) => s.calistir((k) => document.querySelector(`#araclar .arac-grup[data-grup="${k}"] > .arac`)?.dataset.arac ?? null, grup);
  const odak = () => s.calistir(() => document.activeElement?.dataset?.arac ?? null);
  const okaTikla = async (grup) => { const k = await s.kutu(`[popovertarget="arac-menu-${grup}"]`); await s.tikla(k.ox, k.oy); await s.kare(2); };
  const yakin = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
  const temizle = () => s.calistir(() => { cizimListesiYaz([]); cizim.secili = null; cizimKaydet(); yenidenCiz(); });

  // ─── Menüler: gerçek tıklamayla açılır, yeri ──────────────────────────────
  t.esit(await acikMenu(), [], "açılışta hiçbir araç menüsü açık değil");
  t.esit(await s.calistir(() => getComputedStyle(document.querySelector('[popovertarget="arac-menu-cizgiler"]')).opacity), "0", "kategori oku üstüne gelinmeden soluk (görünmez)");
  const grupKutu = await s.kutu('#araclar .arac-grup[data-grup="cizgiler"]');
  await s.fare("mouseMoved", grupKutu.ox, grupKutu.oy);
  await s.bekle(200);
  t.esit(await s.calistir(() => getComputedStyle(document.querySelector('[popovertarget="arac-menu-cizgiler"]')).opacity), "1", "kategorinin üstüne gelince oku görünür");
  await okaTikla("cizgiler");
  t.esit(await acikMenu(), ["arac-menu-cizgiler"], "oka tıklayınca Çizgi araçları menüsü açılır");
  t.esit(await odak(), "trend", "menü açılınca odak ilk satırda (seçili araç yokken)");
  for (const grup of ["imlecler", "cizgiler", "fibonacci", "desenler", "olcum", "sekiller", "notlar"]) {
    if (!(await acikMenu()).includes(`arac-menu-${grup}`)) await okaTikla(grup);
    const yerler = await s.calistir((k) => {
      const m = document.querySelector(`#arac-menu-${k}`).getBoundingClientRect(), c = document.querySelector("#araclar").getBoundingClientRect();
      const d = document.querySelector(`#araclar .arac-grup[data-grup="${k}"]`).getBoundingClientRect();
      return { acik: document.querySelector(`#arac-menu-${k}`).matches(":popover-open"), sagda: m.left >= c.right, icerde: m.top >= 0 && m.bottom <= innerHeight && m.right <= innerWidth,
        hizali: Math.abs(m.top - d.top) <= 1 || Math.abs(m.bottom - d.bottom) <= 1 || m.top <= 7, tekMenu: document.querySelectorAll(".arac-menu:popover-open").length === 1 };
    }, grup);
    t.esit(yerler, { acik: true, sagda: true, icerde: true, hizali: true, tekMenu: true }, `${grup} menüsü sütunun sağında, düğmesine hizalı, ekranın içinde; aynı anda tek menü açık`);
  }
  // Dışarı tıklamak menüyü kapatır, çizim oluşturmaz.
  await s.tikla(g.x + 600, g.y + 400);
  await s.kare(2);
  t.esit([await acikMenu(), (await liste()).length, (await hal()).arac], [[], 0, "imlec"], "grafiğe tıklamak açık menüyü kapatır, çizim oluşmaz");

  // ─── Klavye ────────────────────────────────────────────────────────────────
  await okaTikla("cizgiler");
  await s.tus("ArrowDown");
  await s.tus("ArrowDown");
  t.esit(await odak(), "bilgi", "↓ ↓: üçüncü satır (bilgi çizgisi)");
  await s.tus("End");
  t.esit(await odak(), "gann-kutu", "End: son satır");
  await s.tus("ArrowDown");
  t.esit(await odak(), "trend", "son satırda ↓ başa döner");
  await s.tus("ArrowUp");
  t.esit(await odak(), "gann-kutu", "ilk satırda ↑ sona döner");
  await s.tus("Home");
  t.esit(await odak(), "trend", "Home: ilk satır");
  for (let k = 0; k < 7; k++) await s.tus("ArrowDown");
  t.esit(await odak(), "dikey", "yedi kez ↓: dikey çizgi");
  const iOnce = await s.calistir(() => durum.i);
  await s.tus("Enter");
  await s.kare(2);
  t.esit([await acikMenu(), (await hal()).arac, await grupAraci("cizgiler"), await s.calistir(() => durum.i)], [[], "dikey", "dikey", iOnce],
    "Enter satırı seçer: menü kapanır, kategorinin düğmesi dikey çizgiyi gösterir; tuş sayfaya geçmez");
  t.esit(await s.calistir(() => document.querySelector('#arac-menu-cizgiler [data-arac="dikey"]').getAttribute("aria-checked")), "true", "menüde seçili satır işaretli (aria-checked)");
  await okaTikla("cizgiler");
  t.esit(await odak(), "dikey", "menü yeniden açılınca odak seçili araçta");
  await s.tus("Escape");
  await s.kare(2);
  t.esit([await acikMenu(), (await hal()).arac], [[], "dikey"], "Esc yalnız menüyü kapatır, araç seçili kalır");
  await s.tus("Escape");
  t.esit((await hal()).arac, "imlec", "ikinci Esc imlece döner");
  await okaTikla("cizgiler");
  await okaTikla("sekiller");
  t.esit(await acikMenu(), ["arac-menu-sekiller"], "başka kategorinin oku öncekini kapatıp kendi menüsünü açar");
  await s.tus("Escape");

  // ─── Kategorinin düğmesi, hatırlama, kısayol ───────────────────────────────
  const dugme = await s.kutu('#araclar .arac-grup[data-grup="cizgiler"] > .arac');
  await s.tikla(dugme.ox, dugme.oy);
  t.esit([(await hal()).arac, await acikMenu()], ["dikey", []], "kategorinin düğmesi gösterdiği aracı menü açmadan seçer");
  await s.tus("Escape");
  t.esit((await depoOku(s, DEPO.ayar))?.aracGrubu?.cizgiler, "dikey", "kategorinin son aracı ayarda saklı");
  await yenile(s);
  t.esit([await grupAraci("cizgiler"), (await hal()).arac], ["dikey", "imlec"], "yenileyince kategori son aracı gösterir, seçili araç imleç");
  await s.tus("c");
  t.esit([(await hal()).arac, await grupAraci("cizgiler")], ["arti", "arti"], "C kısayolu menüdeki artı çizgiyi seçer, kategori onu gösterir");
  await s.tus("Escape");
  // Menü satırının ipucu: açıklaması olan satırda menünün sağında
  await okaTikla("cizgiler");
  const satir = await s.kutu('#arac-menu-cizgiler [data-arac="regresyon"]');
  await s.fare("mouseMoved", satir.ox, satir.oy);
  await s.kare(2);
  t.esit(await s.calistir(() => { const el = document.querySelector("#ipucu"), r = document.querySelector('#arac-menu-cizgiler [data-arac="regresyon"]').getBoundingClientRect();
    return [el.hidden, el.querySelector(".ipucu-bas span")?.textContent, el.querySelector(".ek")?.textContent, el.getBoundingClientRect().left >= r.right]; }),
    [false, "Regresyon trendi", "Bir zaman aralığı seç: kapanışların doğrusu ve ±2 standart sapma", true], "açıklamalı satırın ipucu menünün sağında");
  await s.tus("Escape");
  await s.fare("mouseMoved", g.x + 600, g.y + 700);

  // ─── Yeni araçlar: menüden seç, gerçek tıklamalarla çiz, tıklayıp seç, Delete ile sil ────
  // [araç, köşeler (mum farkı i0'a göre, grafik yüksekliği oranı), tıklanacak yer: "ilk" nokta, ilk iki noktanın "orta"sı
  // ya da { dy } (ilk noktadan piksel)]
  const ARACLAR = [
    ["dikey", [[-80, 0.4]], "ilk"],
    ["arti", [[-78, 0.45]], "ilk"],
    ["bilgi", [[-90, 0.6], [-70, 0.4]], "orta"],
    ["trend-acisi", [[-90, 0.6], [-70, 0.45]], "orta"],
    ["regresyon", [[-95, 0.5], [-60, 0.5]], "regresyon"],
    ["fib-zaman", [[-100, 0.5], [-95, 0.55]], "orta"],
    ["xabcd", [[-100, 0.7], [-90, 0.4], [-82, 0.6], [-74, 0.45], [-66, 0.65]], "orta"],
    ["abcd", [[-100, 0.7], [-90, 0.4], [-80, 0.6], [-70, 0.35]], "orta"],
    ["bas-omuz", [[-100, 0.7], [-95, 0.5], [-90, 0.6], [-85, 0.3], [-80, 0.6], [-75, 0.5], [-70, 0.7]], "orta"],
    ["ucgen-desen", [[-100, 0.3], [-95, 0.7], [-85, 0.4], [-80, 0.6]], "orta"],
    ["elliott-itki", [[-100, 0.7], [-95, 0.5], [-90, 0.6], [-80, 0.3], [-75, 0.4], [-70, 0.2]], "orta"],
    ["elliott-duzeltme", [[-100, 0.2], [-92, 0.5], [-86, 0.35], [-78, 0.7]], "orta"],
    ["fiyat-araligi", [[-90, 0.6], [-75, 0.4]], "orta"],
    ["tarih-araligi", [[-90, 0.6], [-75, 0.4]], "orta"],
    ["elips", [[-90, 0.3], [-70, 0.5]], "orta"],
    ["ucgen", [[-95, 0.6], [-85, 0.3], [-75, 0.6]], "orta"],
    ["ok", [[-90, 0.6], [-75, 0.4]], "orta"],
    ["ok-yukari", [[-80, 0.7]], { dy: 10 }],
    ["ok-asagi", [[-82, 0.3]], { dy: -10 }],
    ["fiyat-etiketi", [[-84, 0.5]], { dy: -12 }],
    ["bayrak", [[-86, 0.55]], { dy: -20 }],
  ];
  for (const [ad, koseler, tikYeri] of ARACLAR) {
    await s.ogeyeTikla(`#araclar [data-arac="${ad}"]`);
    await s.kare(1);
    t.esit([(await hal()).arac, await acikMenu()], [ad, []], `${ad}: menüden seçilir, menü kapanır`);
    const yerler = [];
    for (const [dj, oran] of koseler) {
      const y = await yer(s, i0 + dj, oran);
      yerler.push(y);
      await s.tikla(y.x, y.y);
      await s.kare(1);
    }
    await s.kare(2);
    const l = await liste(), c = l[l.length - 1];
    const dogru = l.length === 1 && c.tur === ad && c.n.length === koseler.length && c.n.every((n, k) => n.t === yerler[k].t && yakin(n.p, yerler[k].p));
    t.dogru(dogru, `${ad}: ${koseler.length} tıkla çizildi, noktalar tıklanan mumda ve fiyatta`);
    t.esit(await hal(), { arac: "imlec", secili: c?.id ?? null, yapim: false, imlec: "" }, `${ad}: çizim bitince imlece dönülür, çizim seçili`);
    t.esit(await s.calistir(() => typeof cizimKapali === "undefined" ? [] : [...cizimKapali]), [], `${ad}: çizilirken hata yok (kapatılan çizim yok)`);
    await s.tus("Escape");
    t.esit((await hal()).secili, null, `${ad}: Esc seçimi bırakır`);
    let hedef;
    if (tikYeri === "ilk") hedef = { x: yerler[0].x, y: yerler[0].y };
    else if (tikYeri === "orta") hedef = { x: Math.round((yerler[0].x + yerler[1].x) / 2), y: Math.round((yerler[0].y + yerler[1].y) / 2) };
    else if (tikYeri === "regresyon") {
      hedef = await s.calistir((id) => { const r = document.querySelector("#grafik").getBoundingClientRect(), o = regCizgileri(cizimler().find((x) => x.id === id)).orta;
        return { x: Math.round(r.left + (o.x0 + o.x1) / 2), y: Math.round(r.top + (o.y0 + o.y1) / 2) }; }, c.id);
    } else hedef = { x: yerler[0].x, y: yerler[0].y + tikYeri.dy };
    await s.tikla(hedef.x, hedef.y);
    await s.kare(2);
    t.esit((await hal()).secili, c?.id ?? "?", `${ad}: üstüne tıklayınca seçilir`);
    await s.tus("Delete");
    await s.kare(2);
    t.esit([(await liste()).length, (await hal()).secili], [0, null], `${ad}: Delete ile silinir`);
  }
  t.esit(s.hatalar, [], "yeni araçlar çizilirken sayfada hata yok");

  // ─── Desenler: köşe sayısı dolunca biter, oranlar ──────────────────────────
  await s.ogeyeTikla('#araclar [data-arac="xabcd"]');
  const xp = [];
  for (const [dj, oran] of [[-100, 0.7], [-90, 0.4], [-82, 0.6], [-74, 0.45], [-66, 0.65]]) { const y = await yer(s, i0 + dj, oran); xp.push(y.p); await s.tikla(y.x, y.y); await s.kare(1); }
  const xc = (await liste())[0];
  t.esit((await hal()).yapim, false, "XABCD beşinci köşede kendiliğinden biter");
  const oran = (a0, a1, b0, b1) => Math.abs(b1 - b0) / Math.abs(a1 - a0);
  const oranlar = await s.calistir((id) => { const c = cizimler().find((x) => x.id === id), p = c.n.map((n) => n.p);
    return [desenOrani(p[0], p[1], p[1], p[2]), desenOrani(p[1], p[2], p[2], p[3]), desenOrani(p[2], p[3], p[3], p[4]), desenOrani(p[0], p[1], p[1], p[4])]; }, xc.id);
  const beklenen = [oran(xp[0], xp[1], xp[1], xp[2]), oran(xp[1], xp[2], xp[2], xp[3]), oran(xp[2], xp[3], xp[3], xp[4]), oran(xp[0], xp[1], xp[1], xp[4])];
  t.dogru(oranlar.every((o, k) => yakin(o, beklenen[k], 1e-9)), `XABCD oranları (AB/XA, BC/AB, CD/BC, AD/XA) fiyat farklarından: ${oranlar.map((o) => o.toFixed(3)).join(", ")}`);
  await temizle();

  // ─── Zaman ekseni etiketi ──────────────────────────────────────────────────
  await s.tus("v");
  const dv = await yer(s, i0 - 50, 0.5);
  await s.tikla(dv.x, dv.y);
  await s.kare(2);
  const etiket = () => s.calistir(() => (cizimKatmani.timeAxisViews?.() || []).map((v) => [v.text(), Math.round(v.coordinate())]));
  const tarihYaz = (t) => { const d = new Date(t * 1000), i = d.toISOString(); // grafiğin imleç etiketiyle aynı: "Pzt 1 Oca 2024 12:00"
    return `${["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"][d.getUTCDay()]} ${d.getUTCDate()} ${["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"][d.getUTCMonth()]} ${i.slice(0, 4)} ${i.slice(11, 16)}`; };
  t.esit(await etiket(), [[tarihYaz(dv.t), Math.round(dv.x - g.x)]], "dikey çizginin zamanı zaman ekseninde, çizginin altında (artı imlecinin biçimi)");
  const korMetni = await s.calistir(() => { korDurum.aktif = true; const m = cizimKatmani.timeAxisViews()[0].text(); korDurum.aktif = false; return m; });
  t.dogru(/^(Paz|Pzt|Sal|Çar|Per|Cum|Cmt) \d\d:\d\d$/.test(korMetni), `kör modda etiket tarihsiz: "${korMetni}"`);
  const gizleKutu = await s.kutu("#cizim-gizle");
  await s.tikla(gizleKutu.ox, gizleKutu.oy);
  await s.kare(2);
  t.esit(await etiket(), [], "çizimler gizlenince eksen etiketi de gider");
  await s.tikla(gizleKutu.ox, gizleKutu.oy);
  await s.kare(2);
  await s.tus("c");
  const da = await yer(s, i0 - 40, 0.35);
  await s.tikla(da.x, da.y);
  await s.kare(2);
  t.esit((await etiket()).length, 2, "artı çizgi de zamanını eksende gösterir");
  t.esit(await s.calistir(() => { const c = cizimler().find((x) => x.tur === "arti"); return turCagir(c, "eksen", null)?.length ?? (turCagir(c, "eksen", null) ? 1 : 0); }), 1, "artı çizgi fiyatını fiyat ekseninde gösterir");
  // Taşıyınca dikey çizginin fiyatı değişmez, zamanı değişir
  const dc = (await liste()).find((c) => c.tur === "dikey");
  await s.tus("Escape");
  await s.surukle(dv.x, dv.y, dv.x + 60, dv.y + 80);
  await s.kare(2);
  const dc2 = (await liste()).find((c) => c.tur === "dikey");
  t.esit([dc2.n[0].t > dc.n[0].t, dc2.n[0].p], [true, dc.n[0].p], "dikey çizgi sürüklenince yalnız zamanı değişir");
  await temizle();

  // ─── Regresyon: geleceği gizleme ve bağımsız hesap ─────────────────────────
  const reg = await s.calistir((i0) => {
    const m = durum.mumlar;
    if (!(m.length > i0 + 20)) return null;
    const c = { id: "rg1", tur: "regresyon", n: [{ t: m[i0 - 30][0], p: m[i0 - 30][4] }, { t: m[i0 + 20][0], p: m[i0 + 20][4] }] };
    cizimler().push(c); cizimKaydet(); yenidenCiz();
    const r = regresyonHesapla(c);
    return { r: { i0: r.i0, i1: r.i1, a: r.a, b: r.b, sapma: r.sapma }, kapanis: m.slice(i0 - 30, i0 + 1).map((x) => x[4]) };
  }, i0);
  t.dogru(!!reg, "veride replay'in ötesinde mum var (sahne)");
  const enKucukKareler = (y) => {
    const n = y.length, xo = (n - 1) / 2, yo = y.reduce((a, b) => a + b, 0) / n;
    let pay = 0, payda = 0;
    y.forEach((v, x) => { pay += (x - xo) * (v - yo); payda += (x - xo) ** 2; });
    const b = pay / payda, a = yo - b * xo;
    return { a, b, sapma: Math.sqrt(y.reduce((t, v, x) => t + (v - (a + b * x)) ** 2, 0) / n) };
  };
  const bek = enKucukKareler(reg.kapanis);
  t.esit([reg.r.i0, reg.r.i1], [i0 - 30, i0], "aralık geleceğe uzansa da hesap açılmış son mumda (durum.i) kesilir");
  t.dogru(yakin(reg.r.a, bek.a, 1e-9) && yakin(reg.r.b, bek.b, 1e-9) && yakin(reg.r.sapma, bek.sapma, 1e-9), "doğru ve standart sapma bağımsız en küçük kareler hesabıyla aynı");
  await s.tus("ArrowRight");
  await s.tus("ArrowRight");
  await s.tus("ArrowRight");
  await s.kare(2);
  const reg2 = await s.calistir(() => { const r = regresyonHesapla(cizimler().find((x) => x.id === "rg1")); return { i1: r.i1, a: r.a, b: r.b }; });
  t.esit(reg2.i1, i0 + 3, "replay ilerleyince yeni açılan mumlar hesaba girer");
  const sizinti = await s.calistir((i0) => {
    const m = durum.mumlar, c = cizimler().find((x) => x.id === "rg1"), eski = m[i0 + 5][4];
    m[i0 + 5][4] = eski * 3;
    regBellek.clear();
    const r = regresyonHesapla(c);
    m[i0 + 5][4] = eski;
    regBellek.clear();
    return { a: r.a, b: r.b };
  }, i0);
  t.esit(sizinti, { a: reg2.a, b: reg2.b }, "açılmamış bir mumun kapanışı değişse de sonuç aynı (gelecek okunmaz)");
  await temizle();

  // ─── Fibonacci zaman bölgeleri ─────────────────────────────────────────────
  // Sahne: grafik sağa kaydırılmış, açılmamış mumların yeri görünüyor (kullanıcı sağa kaydırınca olduğu gibi).
  await s.calistir((i0) => diziyiGoster(i0 - 100, i0 + 60), i0);
  await s.kare(4);
  await s.ogeyeTikla('#araclar [data-arac="fib-zaman"]');
  const f0 = await yer(s, i0 - 60, 0.5), f1 = await yer(s, i0 - 55, 0.5);
  await s.tikla(f0.x, f0.y);
  await s.kare(1);
  await s.tikla(f1.x, f1.y);
  await s.kare(2);
  const fz = await s.calistir(() => { const c = cizimler().find((x) => x.tur === "fib-zaman");
    return fibZamanCizgileri(c, grafik.timeScale().width()).map(({ sayi, x }) => [sayi, Math.round(x)]); });
  const fzBek = await s.calistir((i0) => [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144].map((k) => [k, diziX(i0 - 60 + 5 * k)])
    .filter(([, x]) => x != null && x >= -20 && x <= grafik.timeScale().width() + 20).map(([k, x]) => [k, Math.round(x)]), i0);
  t.esit(fz, fzBek, "Fibonacci zaman çizgileri birim (5 mum) × 0, 1, 2, 3, 5, 8, 13 … mumda");
  const sonAcik = await s.calistir(() => durum.i);
  t.dogru(fz.some(([k]) => i0 - 60 + 5 * k > sonAcik), "çizgiler açılmamış mumların yerine de düşer (yalnızca zaman konumu, veri okunmaz)");
  await temizle();

  // ─── Silgi ─────────────────────────────────────────────────────────────────
  const yatayCiz = async (oran) => { await s.tus("y"); const y = await yer(s, i0 - 60, oran); await s.tikla(y.x, y.y); await s.kare(2); return y; };
  const y1 = await yatayCiz(0.3), y2 = await yatayCiz(0.6);
  await s.tus("Escape");
  await s.ogeyeTikla('#araclar [data-arac="silgi"]');
  await s.kare(2);
  let h = await hal();
  t.esit([h.arac, h.imlec.startsWith('url("data:image/svg+xml'), await grupAraci("imlecler")], ["silgi", true, "silgi"], "silgi menüden seçilir: kendi imleci, İmleçler düğmesi silgiyi gösterir");
  await s.tikla(y1.x + 200, y1.y);
  await s.kare(2);
  let l = await liste();
  t.esit([l.length, l[0]?.n[0].p === y2.p, (await hal()).arac], [1, true, "silgi"], "silgiyle tıklanan çizim silinir, öbürü kalır, silgi seçili kalır");
  await s.surukle(y2.x + 200, y2.y, y2.x + 260, y2.y + 5);
  await s.kare(2);
  t.esit((await liste()).length, 1, "silgiyle sürüklemek silmez (grafiği kaydırır)");
  const kilitKutu = await s.kutu("#cizim-kilit");
  await s.tikla(kilitKutu.ox, kilitKutu.oy);
  await s.kare(1);
  const y2Yer = await nokta(s, await s.calistir(() => durum.i) - 30, y2.p);
  await s.tikla(y2Yer.x, y2Yer.y);
  await s.kare(2);
  t.esit([(await liste()).length, (await bildirimler(s)).some((b) => b.includes("Çizimler kilitli"))], [1, true], "kilitliyken silgi silmez, uyarır");
  await s.tikla(kilitKutu.ox, kilitKutu.oy);
  await s.tus("Escape");
  t.esit([(await hal()).arac, await grupAraci("imlecler")], ["imlec", "imlec"], "Esc silgiden imlece döner");
  await temizle();

  // ─── Çizim modunda kal ─────────────────────────────────────────────────────
  const kalKutu = await s.kutu("#cizimde-kal");
  await s.tikla(kalKutu.ox, kalKutu.oy);
  await s.kare(1);
  t.esit(await s.calistir(() => [document.querySelector("#cizimde-kal").classList.contains("aktif"), document.querySelector("#cizimde-kal").getAttribute("aria-pressed")]), [true, "true"],
    "Çizim modunda kal düğmesi açık (aktif, aria-pressed)");
  t.esit((await depoOku(s, DEPO.ayar))?.cizimdeKal, true, "ayar saklandı");
  await s.tus("y");
  for (const oran of [0.3, 0.5]) { const y = await yer(s, i0 - 60, oran); await s.tikla(y.x, y.y); await s.kare(2); }
  t.esit([(await liste()).length, (await hal()).arac], [2, "yatay"], "yatay çizgi iki kez çizilir, araç seçili kalır");
  await s.tus("t");
  for (const [dj, oran] of [[-90, 0.4], [-70, 0.5]]) { const y = await yer(s, i0 + dj, oran); await s.tikla(y.x, y.y); await s.kare(1); }
  await s.kare(2);
  t.esit([(await liste()).length, (await hal()).arac, (await hal()).yapim], [3, "trend", false], "iki noktalı trend de bitince araç seçili kalır");
  await s.ogeyeTikla('#araclar [data-arac="ucgen"]');
  for (const [dj, oran] of [[-95, 0.6], [-85, 0.3], [-75, 0.6]]) { const y = await yer(s, i0 + dj, oran); await s.tikla(y.x, y.y); await s.kare(1); }
  await s.kare(2);
  t.esit([(await liste()).length, (await hal()).arac, (await hal()).yapim], [4, "ucgen", false], "köşe köşe üçgen de bitince araç seçili kalır, yeni üçgene hazır");
  await s.tus("Escape");
  await yenile(s);
  t.esit(await s.calistir(() => document.querySelector("#cizimde-kal").classList.contains("aktif")), true, "yenileyince Çizim modunda kal açık kalır");
  await temizle();
  // Long/Short hariç: pozisyon açılınca imlece dönülür
  const iSon = await s.calistir(() => durum.i), giris = await s.calistir((i) => durum.mumlar[i][4], iSon);
  await s.tus("l");
  const ly = (await nokta(s, iSon, giris)).y + 60;
  await s.tikla(Math.round(g.x + g.w * 0.5), ly);
  await s.kare(4);
  t.esit([(await liste()).some((c) => c.tur === "long"), (await hal()).arac], [true, "imlec"], "Çizim modunda kal açıkken de Long açılınca imlece dönülür");
  await s.tikla(kalKutu.ox, kalKutu.oy);
  t.esit(await s.calistir(() => [document.querySelector("#cizimde-kal").classList.contains("aktif"), ayar.cizimdeKal ?? null]), [false, null], "düğmeye yeniden basınca kapanır");

  // ─── Masa: palet ve ölçüler ────────────────────────────────────────────────
  const olcu = await s.calistir(() => {
    const r = (q) => document.querySelector(q).getBoundingClientRect();
    const a = r("#araclar"), gr = r("#grafik"), st = getComputedStyle(document.documentElement);
    return { sutun: Math.round(a.width), ara: Math.round(gr.left - a.right), grafik: [Math.round(gr.width), Math.round(gr.height)],
      zemin: getComputedStyle(document.querySelector(".masa")).backgroundColor, ara2: st.getPropertyValue("--m-ara").trim(), panel: st.getPropertyValue("--m-panel").trim(),
      altta: Math.round(a.bottom - r("#hepsini-sil").bottom) >= 0 };
  });
  t.esit(olcu, { sutun: 44, ara: 4, grafik: [1320, 868], zemin: "rgb(35, 35, 38)", ara2: "#232326", panel: "#0c0c0d", altta: true },
    "koyu Masa: 44 px araç sütunu, 4 px ara, grafik 1320×868, aralar koyu gri (#232326), paneller #0c0c0d; sütun taşmaz");
  await s.tema(false);
  await s.bekle(50);
  await s.kare(2);
  t.esit(await s.calistir(() => { const st = getComputedStyle(document.documentElement); return [st.getPropertyValue("--m-ara").trim(), st.getPropertyValue("--m-panel").trim()]; }),
    ["#e6e6e9", "#ffffff"], "açık Masa: aralar açık gri, paneller beyaz");
  await s.tema(true);
  t.esit(s.hatalar, [], "sayfada hata yok");
};
module.exports.zamanAsimi = 240000;
