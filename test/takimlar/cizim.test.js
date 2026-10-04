"use strict";

// Çizim araçları: her aracı fareyle oluşturma, seçme, tutamaktan ve gövdeden sürükleme, silme yolları,
// kısayollar, araç çubuğu ve yardım listesi, kalıcılık, zaman dilimi değişince aynı yerde durma,
// parite başına saklama, Fibonacci ayar penceresi.
const { DEPO, replayKonumu, ac, yenile, veriBekle, yer, nokta, fiyat, zamanIndeksi, sec, degerYaz, gorunur, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);
  const g = await s.kutu("#grafik");

  const liste = () => cizimListesi(s);
  const bul = async (id) => (await liste()).find((c) => c.id === id);
  const hal = () => s.calistir(() => {
    const h = grafik.options().handleScroll;
    return { arac: cizim.arac, secili: cizim.secili, yapim: !!cizim.yapim, surukle: !!cizim.surukle,
             kaydirma: typeof h === "object" ? h.pressedMouseMove : h, imlec: document.querySelector("#grafik").style.cursor };
  });
  const yakin = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  const noktaEsit = (n, b) => !!n && n.t === b.t && yakin(n.p, b.p);
  const noktalarEsit = (n, b) => n.length === b.length && n.every((x, k) => noktaEsit(x, b[k]));
  const yaz = (n) => JSON.stringify(n);
  // Seçili çizim çubuğu: [ad, çubuğun kendi düğmeleri (ayar, sil)]. Düğmeler ikonludur: adları aria-label'da.
  // Stil kontrolleri (renk, kalınlık, şablon) ozellestirme takımında sınanır.
  const cubuk = () => s.calistir(() => {
    const el = document.querySelector("#cizim-cubugu");
    if (el.classList.contains("hidden")) return null;
    return [el.querySelector("span").textContent.trim(), [...el.querySelectorAll("button[data-cubuk]")].map((b) => b.getAttribute("aria-label") || b.textContent.trim())];
  });
  // Çizimin c.n[k] noktasının sayfadaki yeri.
  const noktaYeri = async (n) => nokta(s, await zamanIndeksi(s, n.t), n.p);
  const aracDugmesi = (ad) => s.calistir((ad) => document.querySelector(`#araclar [data-arac="${ad}"]`).classList.contains("aktif"), ad);

  // ─── Araç çubuğu ve kısayol listesi ────────────────────────────────────────
  t.esit(await s.calistir(() => [...document.querySelectorAll("#araclar [data-arac]")].map((b) => [b.dataset.arac, b.dataset.ipucu, b.dataset.tus, b.dataset.ek ?? null, b.disabled])), [
    ["imlec", "İmleç", "Esc", null, false],
    ["yatay", "Yatay çizgi", "Y", null, false],
    ["polyline", "Polyline", "P", "Her tıklama bir köşe; çift tık, Enter ya da sağ tık bitirir, ilk köşeye tıklamak şekli kapatır. Backspace son köşeyi geri alır", false],
    ["kutu", "Dikdörtgen", "K", null, false],
    ["fib", "Fibonacci düzeltme", "F", "Çift tık: ayarlar", false],
    ["avwap", "Çapalı VWAP", "A", "Başlangıç mumuna tıkla", false],
    ["long", "Long pozisyon", "L", null, false],
    ["short", "Short pozisyon", "S", null, false],
  ], "araç çubuğu: araçlar, ipuçları, tuşlar");
  t.esit(await s.calistir(() => [...document.querySelector("#araclar").children].map((e) => e.dataset.arac || e.id || (e.classList.contains("h-px") ? "ayrac" : e.classList.contains("mt-auto") ? "bosluk" : "?"))),
    ["imlec", "yatay", "polyline", "kutu", "fib", "avwap", "ayrac", "long", "short", "bosluk", "hepsini-sil"], "araç çubuğunun sırası: çizimler, ayraç, Long/Short, altta çöp");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#araclar [data-arac]")].map((b) => !!b.querySelector("svg") && b.getAttribute("aria-label") === b.dataset.ipucu).every(Boolean)), true, "her araç düğmesinde simge ve erişilebilir ad");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#kisayollar > div")].map((d) => [d.querySelector("kbd").textContent, d.querySelector("span").textContent])), [
    ["Y", "Yatay çizgi"], ["P", "Polyline"], ["K", "Dikdörtgen"], ["F", "Fibonacci düzeltme"], ["A", "Çapalı VWAP"],
    ["L", "Long pozisyon"], ["S", "Short pozisyon"], ["Esc", "İmleç / vazgeç"], ["R", "Replay: başlangıç seç"],
    ["→", "Sonraki mum"], ["Boşluk", "Oynat / durdur"], ["Enter", "Polyline'ı bitir"], ["Delete", "Seçili çizimi sil"],
  ], "yardımdaki kısayol listesi");
  let h = await hal();
  t.esit([h.arac, h.kaydirma, await aracDugmesi("imlec")], ["imlec", true, true], "açılışta imleç seçili, grafik kaydırılabilir");
  // İpucu: araç düğmesinin sağında, tuşuyla.
  let k = await s.kutu('#araclar [data-arac="kutu"]');
  await s.fare("mouseMoved", k.ox, k.oy);
  await s.kare();
  t.esit(await s.calistir(() => { const el = document.querySelector("#ipucu"); return [el.classList.contains("hidden"), el.textContent, el.getBoundingClientRect().left > document.querySelector('#araclar [data-arac="kutu"]').getBoundingClientRect().right]; }),
    [false, "DikdörtgenK", true], "araç ipucu: ad ve tuş, düğmenin sağında");
  await s.fare("mouseMoved", g.x + 400, g.y + 700);

  // ─── Yatay çizgi (tek tık) ─────────────────────────────────────────────────
  await s.tus("y");
  h = await hal();
  t.esit([h.arac, h.kaydirma, h.imlec, await aracDugmesi("yatay"), await aracDugmesi("imlec")], ["yatay", false, "crosshair", true, false], "Y: yatay çizgi aracı seçilir, grafik kaydırması kapanır");
  let a = await yer(s, i0 - 70, 0.15);
  await s.tikla(a.x, a.y);
  let l = await liste();
  const Y1 = l.at(-1);
  t.dogru(l.length === 1 && Y1.tur === "yatay" && noktalarEsit(Y1.n, [a]), `yatay çizgi tıklanan fiyatta (${yaz(Y1)})`);
  h = await hal();
  t.esit([h.arac, h.secili, h.kaydirma, h.imlec], ["imlec", Y1.id, true, ""], "çizimden sonra imlece dönülür, çizim seçili, kaydırma açık");
  t.esit(await cubuk(), ["Yatay çizgi", ["Sil"]], "seçili çizim çubuğu: yatay çizgi");

  // ─── Dikdörtgen: tık-tık ───────────────────────────────────────────────────
  await s.tus("k");
  a = await yer(s, i0 - 120, 0.25);
  let b = await yer(s, i0 - 100, 0.40);
  await s.tikla(a.x, a.y);
  h = await hal();
  t.esit([h.arac, h.yapim, (await liste()).length], ["kutu", true, 1], "ilk tık: kutu yapım aşamasında, henüz kaydedilmedi");
  await s.fare("mouseMoved", b.x - 30, b.y - 30);
  t.esit(await cubuk(), null, "yapım sürerken seçili çizim çubuğu gizli");
  await s.tikla(b.x, b.y);
  l = await liste();
  const K1 = l.at(-1);
  t.dogru(l.length === 2 && K1.tur === "kutu" && noktalarEsit(K1.n, [a, b]), `kutu iki tıkla: köşeler tıklanan noktalarda (${yaz(K1)})`);
  h = await hal();
  t.esit([h.arac, h.secili, h.yapim, h.kaydirma], ["imlec", K1.id, false, true], "kutu bitti: imleç, seçili, kaydırma açık");
  t.esit(await cubuk(), ["Dikdörtgen", ["Sil"]], "seçili çizim çubuğu: dikdörtgen");

  // ─── Dikdörtgen: sürükle-bırak (araç düğmesinden) ──────────────────────────
  await s.ogeyeTikla('#araclar [data-arac="kutu"]');
  t.esit((await hal()).arac, "kutu", "araç düğmesine tıklamak aracı seçer");
  a = await yer(s, i0 - 90, 0.25);
  b = await yer(s, i0 - 75, 0.40);
  await s.surukle(a.x, a.y, b.x, b.y);
  l = await liste();
  const K2 = l.at(-1);
  t.dogru(l.length === 3 && K2.tur === "kutu" && noktalarEsit(K2.n, [a, b]), `kutu sürükle-bırakla (${yaz(K2)})`);
  t.esit((await hal()).arac, "imlec", "sürükle-bıraktan sonra imleç");

  // ─── Fibonacci: tık-tık ve sürükle-bırak ───────────────────────────────────
  await s.tus("f");
  a = await yer(s, i0 - 60, 0.25);
  b = await yer(s, i0 - 45, 0.45);
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  l = await liste();
  const F1 = l.at(-1);
  t.dogru(l.length === 4 && F1.tur === "fib" && noktalarEsit(F1.n, [a, b]), `Fibonacci iki tıkla (${yaz(F1)})`);
  t.esit(await cubuk(), ["Fibonacci", ["Ayarlar", "Sil"]], "seçili çizim çubuğu: Fibonacci (Ayarlar düğmesiyle)");
  await s.tus("F");
  a = await yer(s, i0 - 40, 0.50);
  b = await yer(s, i0 - 33, 0.62);
  await s.surukle(a.x, a.y, b.x, b.y);
  l = await liste();
  const F2 = l.at(-1);
  t.dogru(l.length === 5 && F2.tur === "fib" && noktalarEsit(F2.n, [a, b]), `Fibonacci sürükle-bırakla, büyük harf kısayolla (${yaz(F2)})`);

  // ─── Polyline ──────────────────────────────────────────────────────────────
  // Çift tıkla bitirme: üç tık + dördüncü noktada çift tık = dört köşe.
  await s.tus("p");
  let kose = [await yer(s, i0 - 140, 0.55), await yer(s, i0 - 130, 0.65), await yer(s, i0 - 120, 0.55), await yer(s, i0 - 110, 0.65)];
  for (const v of kose.slice(0, 3)) await s.tikla(v.x, v.y);
  h = await hal();
  t.esit([h.arac, h.yapim, h.kaydirma, (await liste()).length], ["polyline", true, true, 5], "polyline çizilirken: yapım sürüyor, henüz kaydedilmedi, grafik kaydırılabilir");
  // Çizerken Backspace önceki seçili çizimi (F2) silmez; son köşeyi geri alır.
  await s.tus("Backspace");
  t.esit([(await liste()).length, await s.calistir(() => cizim.yapim.c.n.length - 1)], [5, 2], "polyline çizilirken Backspace seçili çizimi silmez, son köşeyi geri alır");
  await s.tikla(kose[2].x, kose[2].y);
  await s.ciftTikla(kose[3].x, kose[3].y);
  l = await liste();
  const P1 = l.at(-1);
  t.dogru(l.length === 6 && P1.tur === "polyline" && !P1.kapali && noktalarEsit(P1.n, kose), `polyline çift tıkla biter, dört köşe (${yaz(P1)})`);
  h = await hal();
  t.esit([h.arac, h.secili, h.yapim, h.kaydirma], ["imlec", P1.id, false, true], "polyline bitti: imleç, seçili, kaydırma açık");
  t.esit(await cubuk(), ["Polyline", ["Sil"]], "seçili çizim çubuğu: polyline");
  // Enter ile bitirme.
  await s.tus("p");
  kose = [await yer(s, i0 - 100, 0.55), await yer(s, i0 - 92, 0.65), await yer(s, i0 - 84, 0.55)];
  for (const v of kose) await s.tikla(v.x, v.y);
  await s.fare("mouseMoved", kose[2].x + 40, kose[2].y + 20);
  await s.tus("Enter");
  l = await liste();
  const P2 = l.at(-1);
  t.dogru(l.length === 7 && P2.tur === "polyline" && !P2.kapali && noktalarEsit(P2.n, kose), `polyline Enter ile biter, üç köşe (${yaz(P2)})`);
  // İlk köşeye tıklayıp kapatma.
  await s.tus("p");
  kose = [await yer(s, i0 - 70, 0.55), await yer(s, i0 - 62, 0.68), await yer(s, i0 - 54, 0.55)];
  for (const v of kose) await s.tikla(v.x, v.y);
  await s.fare("mouseMoved", kose[0].x + 2, kose[0].y + 2);
  t.esit(await s.calistir(() => [cizim.yapim.c.kapali === true, cizim.yapim.c.n.length]), [true, 4], "fare ilk köşenin üstündeyken önizleme kapalı şekil");
  await s.tikla(kose[0].x, kose[0].y);
  l = await liste();
  const P3 = l.at(-1);
  t.dogru(l.length === 8 && P3.tur === "polyline" && P3.kapali === true && noktalarEsit(P3.n, kose), `polyline ilk köşeye tıklayınca kapanır (${yaz(P3)})`);
  // Esc: çizimi atar (kaç köşe olursa olsun). Sağ tık bitirir.
  await s.tus("p");
  a = await yer(s, i0 - 148, 0.30);
  await s.tikla(a.x, a.y);
  await s.tus("Escape");
  h = await hal();
  t.esit([(await liste()).length, h.arac, h.yapim, h.kaydirma], [8, "imlec", false, true], "tek köşeli polyline'da Esc iptal eder");
  await s.tus("p");
  b = await yer(s, i0 - 141, 0.40);
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  await s.tus("Escape");
  h = await hal();
  t.esit([(await liste()).length, h.arac, h.yapim, h.kaydirma], [8, "imlec", false, true], "iki köşeli polyline'da da Esc çizimi atar");
  await s.tus("p");
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  await s.sagTikla(b.x + 40, b.y + 30);
  l = await liste();
  const P4 = l.at(-1);
  t.dogru(l.length === 9 && P4.tur === "polyline" && noktalarEsit(P4.n, [a, b]), `iki köşeli polyline sağ tıkla biter (${yaz(P4)})`);

  // ─── Çapalı VWAP (tek tık) ─────────────────────────────────────────────────
  // Çapadan son açık muma kadar Σ(tipik × hacim) ÷ Σ hacim (kaba kuvvet).
  const kabaAvwap = (capaT) => s.calistir((capaT) => {
    const m = durum.mumlar;
    let pv = 0, v = 0;
    for (let j = m.findIndex((x) => x[0] === capaT); j <= durum.i; j++) { const tipik = (m[j][2] + m[j][3] + m[j][4]) / 3; pv += tipik * m[j][5]; v += m[j][5]; }
    return pv / v;
  }, capaT);
  const avwapSon = (id) => s.calistir((id) => cizim.turler.avwap.eksen(cizim.depo[durum.parite].find((c) => c.id === id)).p, id);
  await s.tus("a");
  a = await yer(s, i0 - 30, 0.5);
  await s.tikla(a.x, a.y);
  l = await liste();
  const A1 = l.at(-1);
  t.dogru(l.length === 10 && A1.tur === "avwap" && A1.n.length === 1 && A1.n[0].t === a.t, `çapalı VWAP tıklanan mumda (${yaz(A1)})`);
  t.yakin(await avwapSon(A1.id), await kabaAvwap(a.t), 1e-9, "çapalı VWAP'ın son değeri kaba kuvvetle aynı");
  t.esit(await cubuk(), ["Çapalı VWAP", ["Sil"]], "seçili çizim çubuğu: çapalı VWAP");
  await s.tus("ArrowRight");
  t.yakin(await avwapSon(A1.id), await kabaAvwap(a.t), 1e-9, "yeni mumda çapalı VWAP artımlı güncellenir (kaba kuvvetle aynı)");

  // ─── Seçme, üzerine gelme, bırakma ─────────────────────────────────────────
  const ortasi = async (c) => {
    const p0 = await noktaYeri(c.n[0]), p1 = await noktaYeri(c.n[1]);
    return { x: Math.round((p0.x + p1.x) / 2), y: Math.round((p0.y + p1.y) / 2) };
  };
  let o = await ortasi(K1);
  await s.fare("mouseMoved", o.x, o.y);
  t.esit(await s.calistir(() => [cizim.uzerinde, document.querySelector("#grafik").style.cursor]), [K1.id, "move"], "kutunun üstünde: tutamaklar görünür, imleç dört yönlü ok");
  let p1 = await noktaYeri(K1.n[1]);
  await s.fare("mouseMoved", p1.x, p1.y);
  t.esit((await hal()).imlec, "nwse-resize", "kutunun sağ alt köşesinde çapraz ok");
  let p0 = await noktaYeri(K1.n[0]);
  await s.fare("mouseMoved", p0.x, o.y + 15);
  t.esit((await hal()).imlec, "ew-resize", "kutunun sol kenarında yatay ok");
  await s.fare("mouseMoved", o.x + 20, p0.y);
  t.esit((await hal()).imlec, "ns-resize", "kutunun üst kenarında dikey ok");
  await s.fare("mouseMoved", g.x + 300, g.y + 780);
  t.esit(await s.calistir(() => [cizim.uzerinde, document.querySelector("#grafik").style.cursor]), [null, ""], "boş yerde imleç ve üzerinde bilgisi sıfırlanır");
  await s.tikla(o.x, o.y);
  h = await hal();
  t.esit([h.secili, h.surukle, h.kaydirma], [K1.id, false, true], "tıklayınca seçilir; bırakınca sürükleme biter, kaydırma açık");
  await s.tus("Escape");
  t.esit([(await hal()).secili, await cubuk()], [null, null], "Esc seçimi bırakır, çubuk gizlenir");
  await s.tikla(o.x, o.y);
  await s.tikla(g.x + 300, g.y + 780);
  t.esit((await hal()).secili, null, "boş yere tıklamak seçimi bırakır");

  // ─── Sürükleme: gövde ──────────────────────────────────────────────────────
  // Kutu gövdesi: 5 mum sağa, 40 piksel aşağı. Zaman mum farkı kadar, fiyat fiyat farkı kadar kayar.
  let dp = (await fiyat(s, o.y + 40)) - (await fiyat(s, o.y));
  let hedefX = Math.round(g.x + (await s.calistir((j) => diziX(j), i0 - 105)));
  await s.surukle(o.x, o.y, hedefX, o.y + 40);
  let c = await bul(K1.id);
  let beklenen = [
    { t: await s.calistir((j) => durum.mumlar[j][0], i0 - 115), p: K1.n[0].p + dp },
    { t: await s.calistir((j) => durum.mumlar[j][0], i0 - 95), p: K1.n[1].p + dp },
  ];
  t.dogru(noktalarEsit(c.n, beklenen), `kutu gövdeden sürüklenir (${yaz(c.n)} ≈ ${yaz(beklenen)})`);
  h = await hal();
  t.esit([h.secili, h.surukle, h.kaydirma], [K1.id, false, true], "sürüklemeden sonra seçili, kaydırma açık");
  t.esit(await s.calistir((a) => JSON.parse(localStorage.getItem(a)).BTCUSDT.find((x) => x.tur === "kutu").n, DEPO.cizim), c.n, "sürükleme bırakılınca depoya yazılır");

  // ─── Sürükleme: köşe tutamağı, kenar tutamağı, kenarın herhangi bir yeri ───
  p1 = await noktaYeri(c.n[1]);
  b = await yer(s, i0 - 93, 0.52);
  await s.surukle(p1.x, p1.y, b.x, b.y);
  let c2 = await bul(K1.id);
  t.dogru(noktalarEsit(c2.n, [c.n[0], b]), `köşe tutamağı yalnızca o köşeyi taşır (${yaz(c2.n)})`);
  // Sol kenarın ortasındaki tutamak: yalnızca zaman.
  p0 = await noktaYeri(c2.n[0]);
  p1 = await noktaYeri(c2.n[1]);
  b = await yer(s, i0 - 118, 0.2);
  await s.surukle(p0.x, Math.round((p0.y + p1.y) / 2), b.x, Math.round((p0.y + p1.y) / 2) + 30);
  c = await bul(K1.id);
  t.dogru(noktalarEsit(c.n, [{ t: b.t, p: c2.n[0].p }, c2.n[1]]), `kenar tutamağı yalnızca zamanı taşır (${yaz(c.n)})`);
  // Üst kenarın herhangi bir yeri (tutamak değil): yalnızca o kenarın fiyatı.
  p0 = await noktaYeri(c.n[0]);
  p1 = await noktaYeri(c.n[1]);
  const kenarX = Math.round(p0.x + (p1.x - p0.x) * 0.22);
  let yeniP = await fiyat(s, p0.y - 20);
  await s.surukle(kenarX, p0.y, kenarX + 25, p0.y - 20);
  c2 = await bul(K1.id);
  t.dogru(noktalarEsit(c2.n, [{ t: c.n[0].t, p: yeniP }, c.n[1]]), `kenarın herhangi bir yerinden tutunca o kenar taşınır (${yaz(c2.n)})`);

  // Yatay çizgi: gövdeden, 25 piksel aşağı.
  p0 = await nokta(s, i0 - 70, Y1.n[0].p);
  dp = (await fiyat(s, p0.y + 25)) - (await fiyat(s, p0.y));
  await s.surukle(p0.x, p0.y, p0.x + 60, p0.y + 25);
  c = await bul(Y1.id);
  t.dogru(yakin(c.n[0].p, Y1.n[0].p + dp), `yatay çizgi sürüklenir (${c.n[0].p} ≈ ${Y1.n[0].p + dp})`);
  t.esit((await hal()).secili, Y1.id, "sürüklenen çizim seçilir");

  // Polyline: köşe tutamağı yalnızca o köşeyi, gövde hepsini taşır.
  p1 = await noktaYeri(P1.n[1]);
  b = await yer(s, i0 - 128, 0.72);
  await s.fare("mouseMoved", p1.x, p1.y);
  t.esit((await hal()).imlec, "pointer", "polyline köşesinde el imleci");
  await s.surukle(p1.x, p1.y, b.x, b.y);
  c = await bul(P1.id);
  t.dogru(noktalarEsit(c.n, [P1.n[0], b, P1.n[2], P1.n[3]]), `polyline köşesi tek başına taşınır (${yaz(c.n)})`);
  const u2 = await noktaYeri(c.n[2]), u3 = await noktaYeri(c.n[3]);
  const orta = { x: Math.round((u2.x + u3.x) / 2), y: Math.round((u2.y + u3.y) / 2) };
  dp = (await fiyat(s, orta.y - 20)) - (await fiyat(s, orta.y));
  const mumGenisligi = await s.calistir(() => diziX(durum.i) - diziX(durum.i - 1));
  await s.surukle(orta.x, orta.y, Math.round(orta.x + 3 * mumGenisligi), orta.y - 20);
  c2 = await bul(P1.id);
  const ileri = (tt, adim) => s.calistir((tt, adim) => durum.mumlar[durum.mumlar.findIndex((m) => m[0] === tt) + adim][0], tt, adim);
  beklenen = [];
  for (const n of c.n) beklenen.push({ t: await ileri(n.t, 3), p: n.p + dp });
  t.dogru(noktalarEsit(c2.n, beklenen), `polyline gövdeden bütün köşeleriyle taşınır (${yaz(c2.n)} ≈ ${yaz(beklenen)})`);
  // Kapalı polyline'ın içi de gövdedir.
  const ic = { x: Math.round(((await noktaYeri(P3.n[0])).x + (await noktaYeri(P3.n[2])).x) / 2), y: (await noktaYeri(P3.n[0])).y + 25 };
  await s.tikla(ic.x, ic.y);
  t.esit((await hal()).secili, P3.id, "kapalı polyline içine tıklanınca seçilir");

  // Fibonacci: tutamak o noktayı taşır.
  p0 = await noktaYeri(F1.n[0]);
  b = await yer(s, i0 - 63, 0.22);
  await s.surukle(p0.x, p0.y, b.x, b.y);
  c = await bul(F1.id);
  t.dogru(noktalarEsit(c.n, [b, F1.n[1]]), `Fibonacci tutamağı o noktayı taşır (${yaz(c.n)})`);

  // Çapalı VWAP: tutamak çapa mumunda (tipik fiyatta), yalnızca zamanı taşır.
  const capaJ = i0 - 30;
  const tipik = await s.calistir((j) => (durum.mumlar[j][2] + durum.mumlar[j][3] + durum.mumlar[j][4]) / 3, capaJ);
  p0 = await nokta(s, capaJ, tipik);
  b = await yer(s, i0 - 36, 0.5);
  await s.surukle(p0.x, p0.y, b.x, p0.y + 40);
  c = await bul(A1.id);
  t.dogru(c.n[0].t === b.t && yakin(c.n[0].p, A1.n[0].p), `çapa tutamağı yalnızca zamanı taşır (${yaz(c.n)})`);
  t.yakin(await avwapSon(A1.id), await kabaAvwap(b.t), 1e-9, "çapa taşınınca VWAP yeni çapadan hesaplanır");

  // ─── Silme yolları ─────────────────────────────────────────────────────────
  // Delete: seçili yatay çizgi.
  c = await bul(Y1.id);
  p0 = await nokta(s, i0 - 70, c.n[0].p);
  await s.tikla(p0.x, p0.y);
  t.esit((await hal()).secili, Y1.id, "yatay çizgi tıklanınca seçilir");
  await s.tus("Delete");
  l = await liste();
  t.esit([l.length, l.some((x) => x.id === Y1.id), (await hal()).secili, await cubuk()], [9, false, null, null], "Delete seçili çizimi siler");
  // Backspace: seçili iki köşeli polyline.
  p0 = await noktaYeri(P4.n[0]);
  p1 = await noktaYeri(P4.n[1]);
  await s.tikla(Math.round((p0.x + p1.x) / 2), Math.round((p0.y + p1.y) / 2));
  t.esit((await hal()).secili, P4.id, "polyline çizgisine tıklanınca seçilir");
  await s.tus("Backspace");
  t.esit((await liste()).some((x) => x.id === P4.id), false, "Backspace seçili çizimi siler");
  // Sağ tık: seçmeden.
  o = await ortasi(K2);
  await s.sagTikla(o.x, o.y);
  l = await liste();
  t.esit([l.length, l.some((x) => x.id === K2.id)], [7, false], "sağ tık altındaki çizimi siler");
  await s.sagTikla(g.x + 300, g.y + 780);
  t.esit((await liste()).length, 7, "boş yerde sağ tık bir şey silmez");
  // Çubuktaki Sil.
  o = await ortasi(F2);
  await s.tikla(o.x, o.y);
  t.esit((await hal()).secili, F2.id, "Fibonacci'nin alanına tıklanınca seçilir");
  await s.ogeyeTikla('#cizim-cubugu [data-cubuk="sil"]');
  l = await liste();
  t.esit([l.length, l.some((x) => x.id === F2.id), await cubuk()], [6, false, null], "çubuktaki Sil seçili çizimi siler");
  t.esit(s.diyaloglar, [], "tek çizim silerken onay sorulmaz");

  // ─── Kısayollar ────────────────────────────────────────────────────────────
  for (const [tus, arac] of [["y", "yatay"], ["p", "polyline"], ["k", "kutu"], ["f", "fib"], ["a", "avwap"], ["l", "long"], ["s", "short"]]) {
    await s.tus(tus);
    t.esit([(await hal()).arac, await aracDugmesi(arac)], [arac, true], `${tus.toUpperCase()} kısayolu ${arac} aracını seçer`);
  }
  await s.tus("Escape");
  h = await hal();
  t.esit([h.arac, h.kaydirma, h.imlec], ["imlec", true, ""], "Esc imlece döner");
  await s.tus("k", { ctrl: true });
  t.esit((await hal()).arac, "imlec", "Ctrl ile basılınca kısayol çalışmaz");
  await s.calistir(() => document.querySelector("#strateji").focus());
  await s.tus("k");
  t.esit((await hal()).arac, "imlec", "seçici odaktayken kısayol çalışmaz");
  await s.calistir(() => document.activeElement.blur());
  await s.ogeyeTikla('#araclar [data-arac="polyline"]');
  await s.ogeyeTikla('#araclar [data-arac="imlec"]');
  t.esit([(await hal()).arac, (await hal()).kaydirma], ["imlec", true], "imleç düğmesi imlece döner");

  // ─── Kalıcılık ─────────────────────────────────────────────────────────────
  const onceki = await liste();
  t.esit(onceki.map((x) => x.tur), ["kutu", "fib", "polyline", "polyline", "polyline", "avwap"], "kalan çizimler");
  await yenile(s);
  t.esit(await liste(), onceki, "çizimler yenilemede aynen korunur");
  t.esit(await depoOkuCizim(s), { BTCUSDT: onceki }, "depodaki kayıt: parite başına çizim listesi");
  t.esit((await hal()).secili, null, "yenilemeden sonra seçili çizim yok");
  o = await ortasi(await bul(K1.id));
  await s.tikla(o.x, o.y);
  t.esit((await hal()).secili, K1.id, "yenilemeden sonra çizim yine tıklanıp seçilir");
  await s.tus("Escape");

  // ─── Zaman dilimi değişince çizim aynı zaman ve fiyatta ────────────────────
  // Çizimin her türü için: ortasının (zamandan bağımsız hesaplanan) ekran yeri o çizime isabet etmeli.
  const zdSec = async (zd) => {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await veriBekle(s, "BTCUSDT", zd);
    await s.calistir(() => document.activeElement.blur());
  };
  const isabetler = async () => {
    const sonuc = [];
    for (const x of await liste()) {
      if (x.tur === "avwap") continue; // yeri hesaptan gelir, aşağıda ayrıca
      const j0 = await zamanIndeksi(s, x.n[0].t), j1 = await zamanIndeksi(s, x.n[1].t);
      sonuc.push(await s.calistir((id, j0, j1) => {
        const c = cizim.depo[durum.parite].find((v) => v.id === id);
        const x0 = diziX(j0), x1 = diziX(j1), y0 = mumSerisi.priceToCoordinate(c.n[0].p), y1 = mumSerisi.priceToCoordinate(c.n[1].p);
        // Gövde ya da (çizim ekranda çok küçükse) bir kenarı: ikisi de "çizim orada" demek.
        return !!cizim.turler[c.tur].isabet(c, (x0 + x1) / 2, (y0 + y1) / 2);
      }, x.id, j0, j1));
    }
    return sonuc;
  };
  t.esit(await isabetler(), [true, true, true, true, true], "4h: her çizim kendi zaman/fiyatında");
  for (const zd of ["1h", "15m", "1D"]) {
    await zdSec(zd);
    t.esit(await liste(), onceki, `${zd}: çizimlerin zamanı ve fiyatı değişmez`);
    t.esit(await isabetler(), [true, true, true, true, true], `${zd}: her çizim ekranda aynı zaman/fiyatta durur`);
    t.yakin(await avwapSon(A1.id), await s.calistir((capaT) => {
      // Çapa anını içeren mumdan son açık muma (bu zaman diliminde) kaba kuvvet.
      const m = durum.mumlar;
      let bas = 0;
      for (let j = 0; j < m.length && m[j][0] <= capaT; j++) bas = j;
      let pv = 0, v = 0;
      for (let j = bas; j <= durum.i; j++) { const tipik = (m[j][2] + m[j][3] + m[j][4]) / 3; pv += tipik * m[j][5]; v += m[j][5]; }
      return pv / v;
    }, onceki.at(-1).n[0].t), 1e-9, `${zd}: çapalı VWAP çapa anını içeren mumdan hesaplanır`);
  }
  await zdSec("4h");

  // ─── Fibonacci ayar penceresi ──────────────────────────────────────────────
  const VARSAYILAN = {
    seviyeler: [
      { d: -0.618, renk: "#9c27b0", acik: false }, { d: -0.272, renk: "#e91e63", acik: false },
      { d: 0, renk: "#787b86", acik: true }, { d: 0.236, renk: "#f23645", acik: true },
      { d: 0.382, renk: "#ff9800", acik: true }, { d: 0.5, renk: "#4caf50", acik: true },
      { d: 0.618, renk: "#089981", acik: true }, { d: 0.786, renk: "#2962ff", acik: true },
      { d: 1, renk: "#787b86", acik: true },
      { d: 1.272, renk: "#e91e63", acik: false }, { d: 1.618, renk: "#9c27b0", acik: false },
    ],
    fiyat: true, dolgu: true, uzat: false, ters: false,
  };
  const fib = () => s.calistir(() => JSON.parse(JSON.stringify(fibAyar())));
  const pencereAcik = () => s.calistir(() => document.querySelector("#fib-ayar").open);
  const satir = (n) => `#fib-satirlar [data-fib-satir="${n}"]`;
  t.esit(await fib(), VARSAYILAN, "Fibonacci varsayılanı: TradingView düzeltme seviyeleri açık, uzatmalar kapalı");
  t.esit(await s.calistir(() => fibSeviyeleri()), [[0, "#787b86"], [0.236, "#f23645"], [0.382, "#ff9800"], [0.5, "#4caf50"], [0.618, "#089981"], [0.786, "#2962ff"], [1, "#787b86"]], "açık seviyeler küçükten büyüğe");
  // Çift tık pencereyi açar.
  c = await bul(F1.id);
  o = await ortasi(c);
  await s.ciftTikla(o.x, o.y);
  t.esit(await pencereAcik(), true, "Fibonacci'ye çift tık ayar penceresini açar");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#fib-satirlar [data-fib-satir]")].map((el) => [el.querySelector('[data-fib="acik"]').checked, el.querySelector('[data-fib="d"]').value, el.querySelector('[data-fib="renk"]').value])),
    VARSAYILAN.seviyeler.map((x) => [x.acik, String(x.d), x.renk]), "pencerede her seviyenin satırı: açık, değer, renk");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#fib-secenekler [data-fib-secenek]")].map((el) => [el.dataset.fibSecenek, el.checked])),
    [["fiyat", true], ["dolgu", true], ["uzat", false], ["ters", false]], "pencerede seçenekler");
  // Pencere açıkken kısayollar çalışmaz.
  await s.calistir(() => document.activeElement.blur());
  await s.tus("k");
  t.esit((await hal()).arac, "imlec", "ayar penceresi açıkken araç kısayolu çalışmaz");
  // Seviye aç/kapa.
  await s.ogeyeTikla(`${satir(3)} [data-fib="acik"]`);
  t.esit((await fib()).seviyeler[3], { d: 0.236, renk: "#f23645", acik: false }, "seviye kapatılır");
  t.esit(await s.calistir(() => fibSeviyeleri().map((x) => x[0])), [0, 0.382, 0.5, 0.618, 0.786, 1], "kapatılan seviye çizilenlerden çıkar");
  await s.ogeyeTikla(`${satir(9)} [data-fib="acik"]`);
  t.esit((await fib()).seviyeler[9].acik, true, "uzatma seviyesi açılır");
  // Değer: virgüllü yazım da olur; geçersiz yazı uygulanmaz.
  await s.ogeyeTikla(`${satir(4)} [data-fib="d"]`);
  await s.calistir(() => document.activeElement.select());
  await s.yaz("0,4");
  t.esit((await fib()).seviyeler[4].d, 0.4, "seviye değeri yazılır (0,4)");
  await s.calistir(() => document.activeElement.select());
  await s.yaz("abc");
  t.esit([(await fib()).seviyeler[4].d, await s.calistir(() => document.activeElement.classList.contains("input-error"))], [0.4, true], "geçersiz değer uygulanmaz, kutu kırmızı olur");
  await s.calistir(() => document.activeElement.select());
  await s.yaz("0.41");
  t.esit([(await fib()).seviyeler[4].d, await s.calistir(() => document.activeElement.classList.contains("input-error"))], [0.41, false], "geçerli değer yazılınca uygulanır");
  // Renk.
  await degerYaz(s, `${satir(5)} [data-fib="renk"]`, "#123456");
  t.esit((await fib()).seviyeler[5].renk, "#123456", "seviye rengi değişir");
  // Ekle / sil.
  await s.ogeyeTikla("#fib-ekle");
  let f = await fib();
  t.esit([f.seviyeler.length, f.seviyeler.at(-1)], [12, { d: 0.705, renk: "#00bcd4", acik: true }], "+ Seviye ekle yeni seviye ekler");
  t.esit(await s.calistir(() => [document.querySelectorAll("#fib-satirlar [data-fib-satir]").length, document.activeElement.dataset.fib, document.activeElement.closest("[data-fib-satir]").dataset.fibSatir]), [12, "d", "11"], "yeni seviyenin değer kutusu odakta");
  // Liste kaydırılabilir; yeni satıra odaklanınca ilk satır görünmez olabilir.
  await s.calistir((sc) => document.querySelector(sc).scrollIntoView({ block: "nearest" }), satir(0));
  await s.ogeyeTikla(`${satir(0)} [data-fib="sil"]`);
  f = await fib();
  t.esit([f.seviyeler.length, f.seviyeler[0].d, await s.calistir(() => document.querySelectorAll("#fib-satirlar [data-fib-satir]").length)], [11, -0.272, 11], "seviye silinir");
  // Seçenekler.
  for (const ad of ["fiyat", "dolgu", "uzat", "ters"]) await s.ogeyeTikla(`#fib-secenekler [data-fib-secenek="${ad}"]`);
  f = await fib();
  t.esit([f.fiyat, f.dolgu, f.uzat, f.ters], [false, false, true, true], "seçenekler: fiyat, dolgu, uzat, ters");
  // Ters çevir: 0 seviyesi ilk noktaya geçer (hesap: fibFiyati).
  t.esit(await s.calistir((id) => { const c = cizim.depo[durum.parite].find((x) => x.id === id); return [fibFiyati(c, 0) === c.n[0].p, fibFiyati(c, 1) === c.n[1].p]; }, F1.id), [true, true], "ters çevirince 0 ilk noktada, 1 ikinci noktada");
  // Kapat (✕) ve kalıcılık.
  await s.ogeyeTikla('#fib-ayar [aria-label="Kapat"]');
  t.esit(await pencereAcik(), false, "✕ pencereyi kapatır");
  const ayarli = await fib();
  await yenile(s);
  t.esit(await fib(), ayarli, "Fibonacci ayarı yenilemede korunur");
  // Çubuktaki Ayarlar düğmesi; Esc pencereyi kapatır.
  c = await bul(F1.id);
  o = await ortasi(c);
  await s.tikla(o.x, o.y);
  t.esit((await hal()).secili, F1.id, "ayarlı Fibonacci seçilir");
  await s.ogeyeTikla('#cizim-cubugu [data-cubuk="ayar"]');
  t.esit(await pencereAcik(), true, "çubuktaki Ayarlar pencereyi açar");
  // Varsayılana dön.
  await s.ogeyeTikla("#fib-sifirla");
  t.esit(await fib(), VARSAYILAN, "Varsayılana dön bütün ayarı sıfırlar");
  t.esit(await s.calistir(() => [document.querySelectorAll("#fib-satirlar [data-fib-satir]").length, document.querySelector('#fib-secenekler [data-fib-secenek="ters"]').checked]), [11, false], "pencere varsayılanla yeniden yazılır");
  await s.tus("Escape");
  t.esit(await pencereAcik(), false, "Esc pencereyi kapatır");
  await yenile(s);
  t.esit(await fib(), VARSAYILAN, "sıfırlanan ayar yenilemede de varsayılan");
  // Soldaki Fib aracına çift tık.
  k = await s.kutu('#araclar [data-arac="fib"]');
  await s.ciftTikla(k.ox, k.oy);
  t.esit(await pencereAcik(), true, "Fib aracına çift tık ayar penceresini açar");
  await s.tus("Escape");
  await s.tus("Escape");
  t.esit([await pencereAcik(), (await hal()).arac], [false, "imlec"], "pencere kapandı, imlece dönüldü");

  // ─── Parite başına ─────────────────────────────────────────────────────────
  await sec(s, "#parite", "ETHUSDT");
  await veriBekle(s, "ETHUSDT", "4h");
  t.esit(await cizimListesi(s, "ETHUSDT"), [], "başka paritede çizim yok");
  await s.tus("y");
  a = await yer(s, await s.calistir(() => durum.i - 40), 0.3);
  await s.tikla(a.x, a.y);
  t.esit((await cizimListesi(s, "ETHUSDT")).map((x) => x.tur), ["yatay"], "çizim o pariteye kaydedilir");
  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "4h");
  t.esit(await liste(), onceki, "ilk paritenin çizimleri yerinde");

  // ─── Bu paritedeki çizimleri sil (çöp) ─────────────────────────────────────
  s.diyalogCevabi(false);
  await s.ogeyeTikla("#hepsini-sil");
  t.esit([s.diyaloglar.at(-1), (await liste()).length], [{ tur: "confirm", mesaj: "BTCUSDT üzerindeki 6 çizim silinsin mi?" }, 6], "çöp önce sorar; vazgeçilirse bir şey silinmez");
  s.diyalogCevabi(true);
  await s.ogeyeTikla("#hepsini-sil");
  t.esit([(await liste()).length, (await cizimListesi(s, "ETHUSDT")).length], [0, 1], "çöp yalnızca bu paritenin çizimlerini siler");
  const n = s.diyaloglar.length;
  await s.ogeyeTikla("#hepsini-sil");
  t.esit(s.diyaloglar.length, n, "silinecek çizim yokken sorulmaz");
  await s.fare("mouseMoved", g.x + 300, g.y + 300);
  await s.kare(2);
  t.esit(await gorunur(s, "#cizim-cubugu"), false, "çizim kalmayınca çubuk gizli");

  t.esit(s.hatalar, [], "sayfada hata yok");
};

const depoOkuCizim = (s) => s.calistir((a) => JSON.parse(localStorage.getItem(a)), DEPO.cizim);
