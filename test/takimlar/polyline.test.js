"use strict";

// Polyline (E2b): TradingView davranışı ve "grafik hiçbir durumda kilitli kalmaz".
// Çizerken kaydırma/yakınlaştırma, bitirme yolları (son köşeye tık, çift tık, Enter, sağ tık, ilk köşe),
// geri alma (Backspace, Ctrl+Z), Esc, bittikten sonra köşe ekleme/silme, takılma senaryoları (yavaş çift tık,
// zaman dilimi/parite değişimi, odak kaybı, işaretçi iptali, grafiğin dışında bırakma, hata), hareketin
// kare başına bir kez işlenmesi, stil. Hepsi gerçek fare ve klavyeyle.
const { DEPO, SAAT, replayKonumu, ac, veriBekle, yer, sec, cizimListesi } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const i0 = await s.calistir(() => durum.i);
  const g = await s.kutu("#grafik");

  const liste = () => cizimListesi(s);
  const hal = () => s.calistir(() => {
    const o = grafik.options(), k = o.handleScroll, y = o.handleScale;
    return { arac: cizim.arac, kose: cizim.yapim ? cizim.yapim.c.n.length - 1 : null, surukle: !!cizim.surukle, secili: cizim.secili,
             kaydirma: typeof k === "object" ? k.pressedMouseMove : k, tekerlek: typeof y === "object" ? y.mouseWheel : y,
             imlec: document.querySelector("#grafik").style.cursor };
  });
  const gorunen = () => s.calistir(() => { const r = gorunenDizi(); return { from: r.from, to: r.to, g: r.to - r.from }; });
  const yapimNoktalari = () => s.calistir(() => cizim.yapim && JSON.parse(JSON.stringify(cizim.yapim.c.n)));
  const yakin = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  const noktaEsit = (n, b) => !!n && n.t === b.t && yakin(n.p, b.p);
  const noktalarEsit = (n, b) => !!n && n.length === b.length && n.every((x, k) => noktaEsit(x, b[k]));
  const yaz = (n) => JSON.stringify(n);
  // Çizim noktasının (zaman, fiyat) sayfadaki yeri (o anki görünüme göre).
  const yeri = (n) => s.calistir((n) => {
    const r = document.querySelector("#grafik").getBoundingClientRect();
    return { x: Math.round(r.left + xHesapla(n.t)), y: Math.round(r.top + yHesapla(n.p)) };
  }, n);
  // Grafik gerçekten kaydırılabiliyor mu: boş bir yerden sürüklenir, görünüm kaymalı. Sonra geri sürüklenir.
  const kaydirilabiliyor = async () => {
    const once = await gorunen();
    await s.surukle(g.x + 500, g.y + 760, g.x + 620, g.y + 760);
    await s.kare(3);
    const sonra = await gorunen();
    await s.surukle(g.x + 620, g.y + 760, g.x + 500, g.y + 760);
    await s.kare(3);
    return Math.abs(sonra.from - once.from) > 3;
  };
  const acik = async (ad) => {
    const h = await hal();
    t.esit([h.kaydirma, h.tekerlek, h.surukle, await kaydirilabiliyor()], [true, true, false, true], `${ad}: grafik kilitli değil (kaydırma ve tekerlek açık, sürükleme kaydırıyor)`);
  };
  const T = async (j, oran) => yer(s, j, oran);

  // ─── Çizerken kaydırma ve yakınlaştırma ────────────────────────────────────
  await s.tus("p");
  let h = await hal();
  t.esit([h.arac, h.kaydirma, h.tekerlek, h.imlec], ["polyline", true, true, "crosshair"], "polyline aracı seçilince grafik kaydırması ve tekerlek açık kalır");
  let a = await T(i0 - 120, 0.30), b = await T(i0 - 105, 0.45);
  await s.tikla(a.x, a.y);
  await s.tikla(b.x, b.y);
  t.esit((await hal()).kose, 2, "iki tıklama: iki köşe");
  let once = await gorunen();
  let n0 = await yapimNoktalari();
  // Basıp sürüklemek grafiği kaydırır, köşe eklemez.
  await s.surukle(g.x + 600, g.y + 500, g.x + 760, g.y + 520);
  await s.kare(3);
  let sonra = await gorunen();
  t.dogru(once.from - sonra.from > 5, `çizerken sürüklemek grafiği kaydırır (${once.from.toFixed(1)} → ${sonra.from.toFixed(1)})`);
  let n1 = await yapimNoktalari();
  t.esit([(await hal()).kose, noktalarEsit(n1.slice(0, 2), n0.slice(0, 2))], [2, true], "sürükleme köşe eklemez; köşeler zamana ve fiyata bağlı, değişmez");
  let a2 = await yeri(a);
  t.dogru(Math.abs(a2.x - a.x) > 20, `kaydırınca köşe ekranda grafikle birlikte kayar (${a.x} → ${a2.x})`);
  // Önizleme noktası fareyi izler.
  let m = await T(i0 - 90, 0.60);
  await s.fare("mouseMoved", m.x, m.y);
  await s.kare();
  n1 = await yapimNoktalari();
  t.dogru(noktaEsit(n1[2], m), `önizleme noktası farenin altında (${yaz(n1[2])} ≈ ${yaz({ t: m.t, p: m.p })})`);
  // Tekerlek yakınlaştırır; fare kıpırdamasa da önizleme farenin altında kalır.
  await s.tekerlek(m.x, m.y, -400);
  await s.kare(4);
  let zum = await gorunen();
  t.dogru(zum.g < sonra.g - 5, `çizerken tekerlek yakınlaştırır (${sonra.g.toFixed(0)} → ${zum.g.toFixed(0)} mum)`);
  n1 = await yapimNoktalari();
  const fareAlti = await s.calistir((x, y) => { const r = document.querySelector("#grafik").getBoundingClientRect(); return noktaBul(x - r.left, y - r.top); }, m.x, m.y);
  t.dogru(noktaEsit(n1[2], fareAlti), "tekerlekten sonra önizleme noktası yine farenin altında");
  t.esit([(await hal()).kose, noktalarEsit(n1.slice(0, 2), n0.slice(0, 2))], [2, true], "tekerlek köşe eklemez, köşeler yerinde");
  await s.tekerlek(m.x, m.y, 400);
  await s.kare(4);
  // Kaydırdıktan sonra tıklama yine köşe ekler.
  let c = await T(i0 - 95, 0.35);
  await s.tikla(c.x, c.y);
  t.esit((await hal()).kose, 3, "kaydırıp yakınlaştırdıktan sonra tıklama köşe ekler");
  // Zaman eksenine ve fiyat eksenine tıklama köşe değildir.
  await s.tikla(g.x + 400, g.y + g.h - 8);
  await s.tikla(g.x + g.w - 20, g.y + 300);
  t.esit((await hal()).kose, 3, "zaman ve fiyat eksenine tıklama köşe eklemez");
  // P'ye yeniden basmak yarım çizimi atmaz.
  await s.tus("p");
  t.esit((await hal()).kose, 3, "çizerken P'ye yeniden basmak çizimi atmaz");
  // Replay'de mum ilerlerken çizim sürer.
  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit([(await hal()).kose, await s.calistir(() => durum.i)], [3, i0 + 1], "çizerken → mum ilerletir, çizim sürer");

  // ─── Geri alma: Backspace, Ctrl+Z ──────────────────────────────────────────
  await s.tus("Backspace");
  n1 = await yapimNoktalari();
  t.esit([(await hal()).kose, noktalarEsit(n1.slice(0, 2), n0.slice(0, 2))], [2, true], "Backspace son köşeyi geri alır");
  await s.tus("z", { ctrl: true });
  t.esit((await hal()).kose, 1, "Ctrl+Z son köşeyi geri alır");
  await s.tus("Backspace");
  h = await hal();
  t.esit([h.kose, h.arac, (await liste()).length], [null, "polyline", 0], "tek köşe varken Backspace çizimi atar, araç seçili kalır");
  await acik("geri alma ile atılan çizimden sonra");

  // ─── Bitirme yolları ───────────────────────────────────────────────────────
  // Son köşeye yeniden (yavaşça) tıklama: tarayıcı çift tık saymasa da biter. Eskiden yok sayılıyor, çizim sürüyordu.
  let kose = [await T(i0 - 150, 0.30), await T(i0 - 142, 0.42), await T(i0 - 134, 0.30)];
  for (const v of kose) await s.tikla(v.x, v.y);
  await s.bekle(700);
  await s.tikla(kose[2].x, kose[2].y + 2);
  let l = await liste();
  t.dogru(l.length === 1 && noktalarEsit(l[0].n, kose) && !l[0].kapali, `son köşeye yeniden tıklamak (yavaş çift tık) bitirir, fazladan köşe yok (${yaz(l.at(-1)?.n)})`);
  h = await hal();
  t.esit([h.arac, h.kose, h.secili], ["imlec", null, l[0].id], "bitince imleç, çizim seçili");
  await acik("son köşeye tıklayarak bitirdikten sonra");

  // Çift tık.
  await s.tus("p");
  kose = [await T(i0 - 125, 0.30), await T(i0 - 117, 0.42), await T(i0 - 109, 0.30), await T(i0 - 101, 0.42)];
  for (const v of kose.slice(0, 3)) await s.tikla(v.x, v.y);
  await s.ciftTikla(kose[3].x, kose[3].y);
  await s.kare();
  l = await liste();
  t.dogru(l.length === 2 && noktalarEsit(l[1].n, kose), `çift tık bitirir: dört köşe (${yaz(l.at(-1)?.n)})`);
  t.esit((await hal()).arac, "imlec", "çift tıktan sonra imleç");

  // Çift tıkın iki tıkı komşu mumlara yapışırsa fazladan köşe kalmaz.
  await s.tus("p");
  kose = [await T(i0 - 95, 0.30), await T(i0 - 87, 0.42), await T(i0 - 79, 0.30)];
  for (const v of kose.slice(0, 2)) await s.tikla(v.x, v.y);
  // İki mumun tam ortasının bir piksel solu ve iki piksel sağı: farklı mumlara yapışır.
  const sinir = await s.calistir((j) => { const r = document.querySelector("#grafik").getBoundingClientRect(); return r.left + (diziX(j) + diziX(j + 1)) / 2; }, kose[2].j);
  const sol = Math.floor(sinir) - 1, sag = Math.floor(sinir) + 2;
  const yapisan = await s.calistir((x1, x2) => { const r = document.querySelector("#grafik").getBoundingClientRect(); return [noktaBul(x1 - r.left, 300).t, noktaBul(x2 - r.left, 300).t]; }, sol, sag);
  t.dogru(yapisan[0] !== yapisan[1], "sınama koşulu: iki tıklama farklı mumlara yapışıyor");
  await s.tikla(sol, kose[2].y, { sayi: 1 });
  await s.tikla(sag, kose[2].y, { sayi: 2 });
  await s.kare();
  l = await liste();
  t.dogru(l.length === 3 && l[2].n.length === 3 && l[2].n[2].t === yapisan[0], `komşu mumlara düşen çift tık fazladan köşe bırakmaz (${yaz(l.at(-1)?.n)})`);

  // Tek köşe varken çift tık çizimi atmaz, bitirmez: çizim sürer.
  await s.tus("p");
  a = await T(i0 - 70, 0.30);
  await s.ciftTikla(a.x, a.y);
  await s.kare();
  h = await hal();
  t.esit([h.arac, h.kose, (await liste()).length], ["polyline", 1, 3], "ilk köşede çift tık: çizim tek köşeyle sürer");
  // Enter.
  b = await T(i0 - 62, 0.42);
  await s.tikla(b.x, b.y);
  await s.fare("mouseMoved", b.x + 50, b.y + 30);
  await s.tus("Enter");
  l = await liste();
  t.dogru(l.length === 4 && noktalarEsit(l[3].n, [a, b]), `Enter bitirir; önizleme noktası köşe olmaz (${yaz(l.at(-1)?.n)})`);

  // Sağ tık: bitirir; tek köşeyle iptal.
  await s.tus("p");
  kose = [await T(i0 - 150, 0.55), await T(i0 - 142, 0.65), await T(i0 - 134, 0.55)];
  for (const v of kose) await s.tikla(v.x, v.y);
  await s.sagTikla(kose[2].x + 60, kose[2].y + 40);
  l = await liste();
  t.dogru(l.length === 5 && noktalarEsit(l[4].n, kose), `sağ tık bitirir (${yaz(l.at(-1)?.n)})`);
  t.esit([(await hal()).arac, s.diyaloglar.length], ["imlec", 0], "sağ tıkla bitince imleç; silme sorusu çıkmaz");
  await s.tus("p");
  await s.tikla(kose[0].x, kose[0].y + 60);
  await s.sagTikla(kose[0].x + 60, kose[0].y + 90);
  h = await hal();
  t.esit([(await liste()).length, h.arac, h.kose], [5, "imlec", null], "tek köşeyle sağ tık iptal eder");
  await acik("sağ tıkla iptalden sonra");

  // İlk köşeye tıklama: kapalı şekil. Önce önizleme kapalı görünür, Backspace kapalılığı da geri alır.
  await s.tus("p");
  kose = [await T(i0 - 125, 0.55), await T(i0 - 117, 0.68), await T(i0 - 109, 0.55)];
  for (const v of kose) await s.tikla(v.x, v.y);
  await s.fare("mouseMoved", kose[0].x + 2, kose[0].y + 2);
  await s.kare();
  t.esit(await s.calistir(() => [cizim.yapim.c.kapali === true, cizim.yapim.c.n.length]), [true, 4], "fare ilk köşenin üstündeyken önizleme kapalı şekil");
  await s.tikla(kose[0].x, kose[0].y);
  l = await liste();
  t.dogru(l.length === 6 && l[5].kapali === true && noktalarEsit(l[5].n, kose), `ilk köşeye tıklamak şekli kapatır (${yaz(l.at(-1))})`);
  const KAPALI = l[5].id;

  // Esc: kaç köşe olursa olsun çizimi atar.
  await s.tus("p");
  kose = [await T(i0 - 95, 0.55), await T(i0 - 87, 0.65), await T(i0 - 79, 0.55)];
  for (const v of kose) await s.tikla(v.x, v.y);
  await s.tus("Escape");
  h = await hal();
  t.esit([(await liste()).length, h.arac, h.kose], [6, "imlec", null], "Esc üç köşeli yarım çizimi atar, imlece döner");
  await acik("Esc'ten sonra");

  // ─── Takılma senaryoları: grafik hiçbir durumda kilitli kalmaz ─────────────
  // Araç değişimi.
  await s.tus("p");
  for (const v of kose.slice(0, 2)) await s.tikla(v.x, v.y);
  await s.ogeyeTikla('#araclar [data-arac="imlec"]');
  h = await hal();
  t.esit([h.arac, h.kose, (await liste()).length], ["imlec", null, 6], "çizerken imleç düğmesi: yarım çizim atılır");
  await acik("araç değişiminden sonra");

  // Zaman dilimi değişimi: yarım çizim korunur, çizmeye devam edilir.
  await s.tus("p");
  for (const v of kose.slice(0, 2)) await s.tikla(v.x, v.y);
  n0 = await yapimNoktalari();
  await s.calistir(() => document.querySelector('#zd-secici input[value="1h"]').click());
  await veriBekle(s, "BTCUSDT", "1h");
  h = await hal();
  n1 = await yapimNoktalari();
  t.esit([h.arac, h.kose, h.kaydirma, noktalarEsit(n1.slice(0, 2), n0.slice(0, 2))], ["polyline", 2, true, true], "çizerken zaman dilimi değişince yarım çizim aynı zaman ve fiyatta sürer");
  const i1 = await s.calistir(() => durum.i);
  c = await T(i1 - 60, 0.60);
  await s.tikla(c.x, c.y);
  await s.tus("Enter");
  l = await liste();
  t.dogru(l.length === 7 && noktalarEsit(l[6].n, [n0[0], n0[1], c]), `zaman dilimi değiştikten sonra çizim tamamlanır (${yaz(l.at(-1)?.n)})`);
  await acik("zaman dilimi değişiminden sonra");
  await s.calistir(() => document.querySelector('#zd-secici input[value="4h"]').click());
  await veriBekle(s, "BTCUSDT", "4h");

  // Parite değişimi: çizimler pariteye ait; yarım çizim atılır, grafik açık kalır.
  await s.tus("p");
  for (const v of kose.slice(0, 2)) await s.tikla(v.x, v.y);
  await sec(s, "#parite", "ETHUSDT");
  await veriBekle(s, "ETHUSDT", "4h");
  h = await hal();
  t.esit([h.arac, h.kose, h.kaydirma, h.tekerlek], ["polyline", null, true, true], "çizerken parite değişince yarım çizim atılır; grafik kilitli değil");
  await s.tus("Escape");
  await acik("parite değişiminden sonra");
  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "4h");
  t.esit([(await liste()).length, (await cizimListesi(s, "ETHUSDT")).length], [7, 0], "yarım çizim hiçbir pariteye yazılmadı");

  // Fare grafiğin dışına çıkıp geri gelir: çizim sürer, grafik açık.
  await s.tus("p");
  kose = [await T(i0 - 95, 0.55), await T(i0 - 87, 0.65), await T(i0 - 79, 0.55)];
  for (const v of kose.slice(0, 2)) await s.tikla(v.x, v.y);
  await s.fare("mouseMoved", g.x + 300, g.y - 20);
  await s.fare("mouseMoved", 5, 5);
  await s.kare();
  // Grafikte basıp dışarıda bırakma: köşe eklenmez.
  await s.fare("mouseMoved", kose[2].x, kose[2].y);
  await s.fare("mousePressed", kose[2].x, kose[2].y, { button: "left", buttons: 1, clickCount: 1 });
  await s.fare("mouseMoved", g.x + 300, g.y - 20, { button: "left", buttons: 1 });
  await s.fare("mouseReleased", g.x + 300, g.y - 20, { button: "left", buttons: 0, clickCount: 1 });
  await s.kare(2);
  // Dışarıda basıp içeride bırakma da köşe değildir.
  await s.fare("mousePressed", g.x + 300, g.y - 20, { button: "left", buttons: 1, clickCount: 1 });
  await s.fare("mouseReleased", kose[2].x, kose[2].y, { button: "left", buttons: 0, clickCount: 1 });
  h = await hal();
  t.esit([h.arac, h.kose, h.kaydirma], ["polyline", 2, true], "grafiğin dışında bırakılan ya da dışında başlayan basış köşe eklemez; çizim sürer");
  // Pencere odağı gidip gelir.
  await s.calistir(() => { window.dispatchEvent(new Event("blur")); window.dispatchEvent(new Event("focus")); });
  await s.tikla(kose[2].x, kose[2].y);
  t.esit((await hal()).kose, 3, "odak gidip geldikten sonra tıklama köşe ekler");
  // Sayfanın başka bir parçası hata verir: çizim bırakılır, grafik açılır.
  await s.calistir(() => hataBildir("deneme", new Error("bilerek")));
  h = await hal();
  t.esit([h.arac, h.kose, (await liste()).length], ["imlec", null, 7], "çizerken hata: yarım çizim bırakılır, imlece dönülür");
  await acik("hatadan sonra");

  // Köşe sürüklenirken pencere odağı kaybolur (Alt+Tab): bırakış hiç gelmez. Sürükleme bırakılmış sayılır.
  l = await liste();
  const P = l[1]; // dört köşeli
  let p = await yeri(P.n[1]);
  await s.tikla(p.x, p.y);
  await s.fare("mousePressed", p.x, p.y, { button: "left", buttons: 1, clickCount: 1 });
  await s.fare("mouseMoved", p.x + 30, p.y + 40, { button: "left", buttons: 1 });
  await s.kare();
  h = await hal();
  t.esit([h.surukle, h.kaydirma], [true, false], "köşe sürüklenirken grafik kaydırması kapalı");
  await s.calistir(() => window.dispatchEvent(new Event("blur")));
  h = await hal();
  t.esit([h.surukle, h.kaydirma, h.tekerlek], [false, true, true], "sürüklerken odak kaybı: sürükleme biter, kaydırma açılır");
  let Pn = (await liste())[1].n;
  t.dogru(!noktaEsit(Pn[1], P.n[1]) && noktaEsit(Pn[0], P.n[0]), "köşe bırakıldığı yerde kaldı ve kaydedildi");
  // Düğme hâlâ basılıyken gelen hareket çizimi artık taşımaz.
  await s.fare("mouseMoved", p.x + 80, p.y + 90, { button: "left", buttons: 1 });
  await s.kare();
  t.dogru(noktalarEsit((await liste())[1].n, Pn), "odak kaybından sonraki fare hareketi çizimi taşımaz");
  await s.fare("mouseReleased", p.x + 80, p.y + 90, { button: "left", buttons: 0, clickCount: 1 });
  await acik("sürüklerken odak kaybından sonra");

  // İşaretçi iptali (tarayıcı sürüklemeyi keser).
  p = await yeri(Pn[2]);
  await s.fare("mouseMoved", p.x, p.y);
  await s.fare("mousePressed", p.x, p.y, { button: "left", buttons: 1, clickCount: 1 });
  await s.fare("mouseMoved", p.x + 10, p.y + 10, { button: "left", buttons: 1 });
  await s.kare();
  t.esit((await hal()).surukle, true, "köşe tutuldu");
  await s.calistir(() => document.querySelector("#grafik").dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: 1 })));
  h = await hal();
  t.esit([h.surukle, h.kaydirma], [false, true], "işaretçi iptali: sürükleme biter, kaydırma açılır");
  await s.fare("mouseReleased", p.x + 10, p.y + 10, { button: "left", buttons: 0, clickCount: 1 });
  await acik("işaretçi iptalinden sonra");

  // Sürüklerken Esc: sürükleme sürerken kaydırma açılmaz; bırakınca açılır.
  p = await yeri(Pn[3]);
  await s.fare("mouseMoved", p.x, p.y);
  await s.fare("mousePressed", p.x, p.y, { button: "left", buttons: 1, clickCount: 1 });
  await s.fare("mouseMoved", p.x + 10, p.y + 10, { button: "left", buttons: 1 });
  await s.tus("Escape");
  h = await hal();
  t.esit([h.surukle, h.kaydirma], [true, false], "sürüklerken Esc: sürükleme sürüyor, grafik onunla birlikte kaymaz");
  await s.fare("mouseReleased", p.x + 10, p.y + 10, { button: "left", buttons: 0, clickCount: 1 });
  await acik("sürüklerken Esc ve bırakıştan sonra");

  // ─── İki noktalı araç (kutu): sürükle-bırak kalır, tekerlek açık, dışarıda bırakış bitirir ────
  await s.tus("k");
  h = await hal();
  t.esit([h.arac, h.kaydirma, h.tekerlek], ["kutu", false, true], "kutu aracı: sürükleme çizer (kaydırma kapalı), tekerlek açık");
  once = await gorunen();
  await s.tekerlek(g.x + 500, g.y + 300, -300);
  await s.kare(4);
  sonra = await gorunen();
  t.dogru(sonra.g < once.g - 3, `kutu aracı seçiliyken tekerlek yakınlaştırır (${once.g.toFixed(0)} → ${sonra.g.toFixed(0)})`);
  await s.tekerlek(g.x + 500, g.y + 300, 300);
  await s.kare(4);
  a = await T(i0 - 60, 0.55);
  await s.fare("mouseMoved", a.x, a.y);
  await s.fare("mousePressed", a.x, a.y, { button: "left", buttons: 1, clickCount: 1 });
  await s.fare("mouseMoved", a.x + 60, a.y + 60, { button: "left", buttons: 1 });
  await s.fare("mouseMoved", a.x + 60, g.y - 30, { button: "left", buttons: 1 });
  await s.fare("mouseReleased", a.x + 60, g.y - 30, { button: "left", buttons: 0, clickCount: 1 });
  l = await liste();
  h = await hal();
  const K = l.at(-1);
  const ustFiyat = await s.calistir(() => mumSerisi.coordinateToPrice(0));
  t.dogru(l.length === 8 && K.tur === "kutu" && noktaEsit(K.n[0], a) && yakin(K.n[1].p, ustFiyat), `kutu sürüklenirken grafiğin dışında bırakılınca biter, köşe grafiğin kenarında (${yaz(K)})`);
  t.esit([h.arac, h.kose, h.kaydirma], ["imlec", null, true], "dışarıda bırakılan kutudan sonra imleç, kaydırma açık");
  // Kutu çizerken odak kaybı: yarım kutu ikinci tıklamayı bekler, grafik kilitlenmez (Esc atar).
  await s.tus("k");
  a = await T(i0 - 40, 0.55);
  await s.fare("mouseMoved", a.x, a.y);
  await s.fare("mousePressed", a.x, a.y, { button: "left", buttons: 1, clickCount: 1 });
  await s.fare("mouseMoved", a.x + 30, a.y + 30, { button: "left", buttons: 1 });
  await s.calistir(() => window.dispatchEvent(new Event("blur")));
  await s.fare("mouseReleased", a.x + 30, a.y + 30, { button: "left", buttons: 0, clickCount: 1 });
  t.esit([(await hal()).arac, (await liste()).length], ["kutu", 8], "kutu çizerken odak kaybı: bırakış kutuyu bitirmez, ikinci tıklama beklenir");
  await s.tus("Escape");
  await acik("yarım kutudan Esc ile çıkınca");

  // ─── Bittikten sonra: kenara çift tık köşe ekler, köşede Delete köşeyi siler ────
  l = await liste();
  const D = l[1]; // dört köşeli, açık
  const u0 = await yeri(D.n[2]), u1 = await yeri(D.n[3]);
  const orta = { x: Math.round((u0.x + u1.x) / 2), y: Math.round((u0.y + u1.y) / 2) };
  await s.ciftTikla(orta.x, orta.y);
  await s.kare();
  let Dn = (await liste())[1].n;
  const eklenen = await s.calistir((x, y) => { const r = document.querySelector("#grafik").getBoundingClientRect(); return noktaBul(x - r.left, y - r.top); }, orta.x, orta.y);
  t.dogru(Dn.length === 5 && noktaEsit(Dn[3], eklenen) && noktaEsit(Dn[2], D.n[2]) && noktaEsit(Dn[4], D.n[3]), `kenara çift tık oraya köşe ekler (${yaz(Dn)})`);
  t.esit((await hal()).secili, D.id, "köşe eklenen çizim seçili");
  // Köşeye çift tık köşe eklemez.
  await s.ciftTikla(u0.x, u0.y);
  await s.kare();
  t.esit((await liste())[1].n.length, 5, "köşeye çift tık köşe eklemez");
  // Fare köşenin üstündeyken Delete: yalnızca o köşe.
  p = await yeri(Dn[3]);
  await s.tikla(p.x, p.y);
  await s.kare();
  await s.tus("Delete");
  let Ds = (await liste())[1];
  t.dogru(!!Ds && Ds.id === D.id && Ds.n.length === 4 && noktaEsit(Ds.n[2], D.n[2]) && noktaEsit(Ds.n[3], D.n[3]), `köşenin üstündeyken Delete yalnızca o köşeyi siler (${yaz(Ds?.n)})`);
  // Fare kıpırdamadan ikinci Delete çizimi silmez.
  await s.tus("Delete");
  t.esit([(await liste()).length, (await liste())[1].n.length], [8, 4], "ardından fare kıpırdamadan basılan Delete çizimin tamamını silmez");
  // Kapalı üçgende köşe silinemez (üçten aza iner): Delete çizimi siler. Önce gövdede Delete: çizim.
  l = await liste();
  const UC = l.find((x) => x.id === KAPALI);
  p = await yeri(UC.n[0]);
  await s.tikla(p.x, p.y);
  await s.kare();
  await s.tus("Delete");
  t.esit((await liste()).some((x) => x.id === KAPALI), false, "kapalı üçgenin köşesinde Delete: köşe silinemez, çizim silinir");
  // Fare köşede değilken Delete seçili çizimi siler (eski davranış).
  p = await yeri(Ds.n[0]);
  const p1 = await yeri(Ds.n[1]);
  await s.tikla(Math.round((p.x + p1.x) / 2), Math.round((p.y + p1.y) / 2));
  await s.kare();
  await s.tus("Delete");
  t.esit((await liste()).some((x) => x.id === D.id), false, "gövdeye tıklayıp Delete çizimi siler");
  // Sayfa yenilemeye gerek kalmadan depo: eklenen/silinen köşeler kaydedildi.
  t.esit(await s.calistir(() => JSON.parse(localStorage.getItem("backtest-replay-cizimler")).BTCUSDT.length), (await liste()).length, "değişiklikler depoya yazıldı");

  // ─── Fare hareketi kare başına bir kez işlenir ─────────────────────────────
  await s.tus("p");
  kose = [await T(i0 - 150, 0.20), await T(i0 - 142, 0.26)];
  for (const v of kose) await s.tikla(v.x, v.y);
  await s.kare(2);
  const sayim = await s.calistir(async (x, y) => {
    let yayin = 0;
    const birak = olay.dinle("cizim", () => { yayin++; }, "test");
    const el = document.querySelector("#grafik");
    for (let k = 1; k <= 8; k++) el.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, clientX: x + 5 * k, clientY: y + 3 * k, pointerId: 1 }));
    const hemen = yayin;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    birak();
    const r = el.getBoundingClientRect(), son = cizim.yapim.c.n.at(-1), beklenen = noktaBul(x + 40 - r.left, y + 24 - r.top);
    return { hemen, sonra: yayin, sonKonum: son.t === beklenen.t && Math.abs(son.p - beklenen.p) < 1e-9 };
  }, kose[1].x + 20, kose[1].y + 20);
  t.esit(sayim, { hemen: 0, sonra: 1, sonKonum: true }, "aynı karedeki 8 fare hareketi tek yeniden çizimle, son konuma göre işlenir");
  // Bekleyen hareket tıklamadan önce işlenir (konum kaybolmaz): hareket + hemen Enter.
  await s.tus("Escape");

  // ─── Stil: çizim stilini cizimStili(c)'den okur ─────────────────────────────
  l = await liste();
  const SID = l.find((x) => x.tur === "polyline" && x.n.length === 3 && !x.kapali).id;
  const cizdir = (id, stil, kapali) => s.calistir((id, stil, kapali) => {
    const c0 = cizim.depo.BTCUSDT.find((x) => x.id === id), c = { ...c0, ...(stil ? { stil } : {}), ...(kapali ? { kapali: true } : {}) };
    const kayit = { cizgi: null, dolgu: null };
    let tire = "";
    const ctx = new Proxy({}, {
      get: (h, ad) => ad === "setLineDash" ? (d) => { tire = d.join(","); }
        : ad === "stroke" ? () => { kayit.cizgi = [h.strokeStyle, h.lineWidth, tire]; }
        : ad === "fill" ? () => { kayit.dolgu = h.fillStyle; }
        : ad in h ? h[ad] : () => {},
      set: (h, ad, v) => { h[ad] = v; return true; },
    });
    cizim.turler.polyline.ciz(ctx, c, { width: 1000, height: 600 }, false, cizimStili(c));
    return kayit;
  }, id, stil, kapali);
  t.esit(await cizdir(SID), { cizgi: [await s.calistir(() => masaRengi("cizim")), 1.5, ""], dolgu: null }, "varsayılan stil: çizim rengi (--m-cizim) 1,5 px düz, açık çizgide dolgu yok");
  t.esit(await cizdir(SID, { renk: "#f23645", kalinlik: 3, cizgi: "kesik", dolgu: "#089981", dolguSaydamlik: 0.4 }, true),
    { cizgi: ["#f23645", 3, "6,4"], dolgu: "rgba(8,153,129,0.4)" }, "çizimin kendi stili: renk, kalınlık, kesik çizgi, dolgu rengi ve saydamlığı");

  h = await hal();
  t.esit([h.arac, h.kose, h.surukle], ["imlec", null, false], "sonda yarım iş yok");
  await acik("sonda");
  t.esit(s.hatalar.filter((x) => !/bilerek/.test(x)), [], "sayfada (bilerek üretilen dışında) hata yok");
};
