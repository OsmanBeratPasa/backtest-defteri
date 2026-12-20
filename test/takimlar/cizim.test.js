"use strict";

// Çizim araçları: her aracı fareyle oluşturma, seçme, tutamaktan ve gövdeden sürükleme, silme yolları,
// kısayollar, araç çubuğu ve yardım listesi, kalıcılık, zaman dilimi değişince aynı yerde durma,
// parite başına saklama, Fibonacci varsayılanı (ayar penceresi: fib.test.js).
const { DEPO, replayKonumu, ac, yenile, veriBekle, yer, nokta, fiyat, zamanIndeksi, sec, gorunur, cizimListesi , FIB_SEVIYELER } = require("./_yardimci");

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
  // Seçili çizimin ayarları (ikinci satır): [ad, kendi düğmeleri (ayar, sil)]. Düğmeler ikonludur: adları aria-label'da.
  // "Seçimi bırak" her çizimde var; masa takımında sınanır.
  // Stil kontrolleri (renk, kalınlık, şablon) ozellestirme takımında sınanır.
  const cubuk = () => s.calistir(() => {
    const el = document.querySelector("#cizim-ayar");
    if (!document.querySelector("#satir").classList.contains("secili")) return null;
    return [el.querySelector("span").textContent.trim(), [...el.querySelectorAll('button[data-cubuk]:not([data-cubuk="birak"])')].map((b) => b.getAttribute("aria-label") || b.textContent.trim())];
  });
  // Çizimin c.n[k] noktasının sayfadaki yeri.
  const noktaYeri = async (n) => nokta(s, await zamanIndeksi(s, n.t), n.p);
  const aracDugmesi = (ad) => s.calistir((ad) => document.querySelector(`#araclar [data-arac="${ad}"]`).classList.contains("aktif"), ad);

  // ─── Araç çubuğu ve kısayol listesi ────────────────────────────────────────
  // Tur 45: araçlar kategorilere toplanır. Sütunda kategori başına tek düğme (kategorinin seçili aracı; açılışta menünün
  // ilki), yanında menüyü açan ok; menüde bölüm başlıkları ve satırlar (simge, ad, kısayol). Menülerin açılıp kapanması,
  // kategorinin son seçilen aracı hatırlaması ve klavye: arac-menu takımı.
  t.esit(await s.calistir(() => [...document.querySelector("#araclar").children].map((e) =>
    e.classList.contains("arac-grup") ? "grup:" + e.dataset.grup : e.classList.contains("arac-ayrac") ? "ayrac" : e.dataset.arac || e.id || "?")),
    ["grup:imlecler", "ayrac", "grup:cizgiler", "grup:fibonacci", "grup:desenler", "grup:olcum", "grup:sekiller", "grup:notlar", "ayrac", "long", "short",
      "cizimde-kal", "cizim-gizle", "cizim-kilit", "nesne-dugme", "hepsini-sil"],
    "araç sütununun sırası: imleçler, ayraç, altı kategori, ayraç, Long/Short, çizim modunda kal, gizle, kilit, nesne listesi, çöp");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#araclar > .arac[data-arac], #araclar > .arac-grup > .arac")].map((b) =>
    [b.dataset.arac, b.dataset.ipucu, b.dataset.tus ?? null, b.dataset.ek ?? null, b.disabled])), [
    ["imlec", "İmleç", "Esc", null, false],
    ["trend", "Trend çizgisi", "T", null, false],
    ["fib", "Fibonacci düzeltme", "F", "Çift tık: ayarlar", false],
    ["xabcd", "XABCD deseni", null, "5 tık: X, A, B, C, D", false],
    ["olcum", "Ölçüm", "M", "İki nokta arası fiyat farkı, yüzde, mum ve süre", false],
    ["kutu", "Dikdörtgen", "K", null, false],
    ["metin", "Metin", "X", "Grafiğe tıkla ve yaz · Çift tık: düzenle", false],
    ["long", "Long pozisyon", "L", null, false],
    ["short", "Short pozisyon", "S", null, false],
  ], "sütundaki düğmeler: her kategorinin ilk aracı ve Long/Short; ipucu, tuş, açıklama");
  const menuler = await s.calistir(() => Object.fromEntries([...document.querySelectorAll("#araclar .arac-menu")].map((m) => [m.id.replace("arac-menu-", ""),
    [...m.querySelectorAll(".arac-menu-baslik, .arac-satir")].map((e) => e.classList.contains("arac-menu-baslik") ? "# " + e.textContent
      : [e.dataset.arac, e.querySelector(".arac-satir-ad").textContent, e.querySelector(".arac-satir-tus")?.textContent ?? null, e.dataset.ek ?? null])])));
  t.esit(menuler, {
    imlecler: [
      ["imlec", "İmleç", "Esc", null],
      ["silgi", "Silgi", null, "Tıkladığın çizimi siler · Esc: imlece dön"],
    ],
    cizgiler: [
      "# Çizgiler",
      ["trend", "Trend çizgisi", "T", null],
      ["isin", "Işın", null, null],
      ["bilgi", "Bilgi çizgisi", null, "Fiyat farkı, yüzde, mum sayısı, süre ve açı"],
      ["uzatilmis", "Uzatılmış çizgi", null, null],
      ["trend-acisi", "Trend açısı", null, null],
      ["yatay", "Yatay çizgi", "Y", null],
      ["yatay-isin", "Yatay ışın", "J", null],
      ["dikey", "Dikey çizgi", "V", null],
      ["arti", "Artı çizgi", "C", null],
      "# Kanallar",
      ["kanal", "Paralel kanal", null, null],
      ["regresyon", "Regresyon trendi", null, "Bir zaman aralığı seç: kapanışların doğrusu ve ±2 standart sapma"],
      "# Dirgenler",
      ["dirgen", "Dirgen (Andrews)", null, "3 tık: kök ve iki kanal ucu; orta çizgi ile 0,5 ve 1 paralelleri"],
      ["schiff", "Schiff dirgeni", null, "3 tık: kök ilk iki noktanın fiyat ortasına kayar"],
      ["schiff-degis", "Değiştirilmiş Schiff", null, "3 tık: kök ilk iki noktanın tam ortasına kayar"],
      ["ic-dirgen", "İç dirgen", null, "3 tık: taban çizgisi P0–P1 ortasından P2'ye kurulur"],
      "# Gann",
      ["gann-yelpaze", "Gann yelpazesi", null, "2 tık: ikinci nokta 1/1 açısını belirler (1/8 … 8/1)"],
      ["gann-kutu", "Gann kutusu", null, "2 tık: 0 · 0,25 · 0,382 · 0,5 · 0,618 · 0,75 · 1 ızgarası"],
    ],
    fibonacci: [
      ["fib", "Fibonacci düzeltme", "F", "Çift tık: ayarlar"],
      ["fib-uzatma", "Trend tabanlı Fibonacci uzatması", null, "Üç tık: hareketin başı, sonu, geri çekilmenin bittiği yer · Çift tık: ayarlar"],
      ["fib-zaman", "Fibonacci zaman bölgeleri", null, "İki tık: 0 ve 1; çizgiler 0, 1, 2, 3, 5, 8, 13 … birimde"],
      "# Barbarians",
      ["fib-barbar-denge", "Barbar Denge (0,5)", null, "Yalnız 0,5 orta çizgi · beyaz"],
      ["fib-barbar-altin", "Barbar Altın Bölge", null, "0,5 · 0,618–0,66 · 0,786–0,886 · beyaz"],
      ["fib-barbar-pazartesi", "Barbar Pazartesi Aralığı", null, "Pazartesi aralığı ve ±0,5 / ±1 uzatmalar · beyaz"],
      ["fib-barbar-tam", "Barbar Tam Fib", null, "Tüm Barbarians seviyeleri birlikte · beyaz"],
      "# Diğer",
      ["fib-kanal", "Fibonacci kanalı", null, "3 tık: taban çizgisi ve paralel kanal yüksekliği"],
      ["fib-yelpaze", "Fibonacci hız direnç yelpazesi", null, "2 tık: fiyat ve zaman oranı ışınları"],
      ["fib-yay", "Fibonacci yayları", null, "2 tık: merkez ve yarıçap; ekran pikselinde yarım yaylar"],
      ["fib-daire", "Fibonacci daireleri", null, "2 tık: merkez ve 1 yarıçapı; ekran pikselinde tam daireler"],
      ["fib-kama", "Fibonacci kaması", null, "3 tık: tepe noktası ve iki kama kolu"],
      ["fib-trend-zaman", "Trend tabanlı Fibonacci zamanı", null, "3 tık: P0–P1 zaman birimi, P2'den itibaren dikey oran çizgileri"],
    ],
    desenler: [
      "# Grafik desenleri",
      ["xabcd", "XABCD deseni", null, "5 tık: X, A, B, C, D"],
      ["abcd", "ABCD deseni", null, "4 tık: A, B, C, D"],
      ["bas-omuz", "Baş ve omuzlar", null, "7 tık: başlangıç, sol omuz, boyun, baş, boyun, sağ omuz, bitiş"],
      ["ucgen-desen", "Üçgen deseni", null, "4 tık: A, B, C, D"],
      ["cypher", "Cypher deseni", null, "5 tık: X, A, B, C, D"],
      ["uc-surus", "Üç sürüş", null, "7 tık: 0, 1, A, 2, B, 3, C"],
      "# Elliott dalgaları",
      ["elliott-itki", "Elliott itki dalgası", null, "6 tık: (0) (1) (2) (3) (4) (5)"],
      ["elliott-duzeltme", "Elliott düzeltme dalgası", null, "4 tık: (0) (A) (B) (C)"],
      ["elliott-ucgen", "Elliott üçgen dalgası (ABCDE)", null, "6 tık: (0) (A) (B) (C) (D) (E)"],
      ["elliott-wxy", "Elliott birleşik dalga (WXY)", null, "4 tık: (0) (W) (X) (Y)"],
      ["elliott-wxyxz", "Elliott üçlü dalga (WXYXZ)", null, "6 tık: (0) (W) (X) (Y) (X) (Z)"],
      "# Döngüler",
      ["dongu-cizgileri", "Döngü çizgileri", null, "İki tık: aralık kadar eşit aralıklı dikey çizgiler"],
      ["sinus-cizgisi", "Sinüs çizgisi", null, "İki tık: yarım dalga (tepe ve dip)"],
    ],
    olcum: [
      "# Ölçüm",
      ["olcum", "Ölçüm", "M", "İki nokta arası fiyat farkı, yüzde, mum ve süre"],
      ["fiyat-araligi", "Fiyat aralığı", null, "İki fiyat arası fark ve yüzde"],
      ["tarih-araligi", "Tarih aralığı", null, "İki zaman arası mum sayısı ve süre"],
      "# Hacim",
      ["avwap", "Çapalı VWAP", "A", "Başlangıç mumuna tıkla"],
      ["hacim-araligi", "Hacim profili (sabit aralık)", "H", "İki mum seç: aradaki hacmin dağılımı · Çift tık: ayarlar"],
      ["tpo-araligi", "Market profile (sabit aralık)", "U", "İki mum seç: aradaki TPO profili · Çift tık: ayarlar"],
    ],
    sekiller: [
      "# Şekiller",
      ["kutu", "Dikdörtgen", "K", null],
      ["elips", "Elips", null, null],
      ["ucgen", "Üçgen", null, "Üç tık: üç köşe"],
      ["polyline", "Polyline", "P", "Her tıklama bir köşe; çift tık, Enter ya da sağ tık bitirir, ilk köşeye tıklamak şekli kapatır. Backspace son köşeyi geri alır"],
      ["dondurulmus-dikdortgen", "Döndürülmüş dikdörtgen", null, "Üç tık: taban iki ucu ve yükseklik"],
      ["daire", "Daire", null, "İki tık: merkez ve yarıçap"],
      ["yay", "Yay", null, "Üç tık: başlangıç, bitiş ve yay tepesi"],
      ["egri", "Eğri", null, "Üç tık: başlangıç, bitiş ve kontrol noktası"],
      ["cift-egri", "Çift eğri", null, "Dört tık: başlangıç, bitiş, kontrol 1 ve kontrol 2"],
      "# Fırçalar",
      ["firca", "Fırça", "B", "Basılı tutup çiz, bırakınca biter"],
      ["vurgulayici", "Vurgulayıcı", null, "Basılı tutup çiz, bırakınca biter · yarı saydam, kalın"],
      "# Oklar",
      ["ok-firca", "Ok fırçası", null, "Basılı tutup çiz, bırakınca biter · ucunda ok"],
      ["ok", "Ok", null, null],
      ["ok-yukari", "Yukarı ok işareti", null, "Grafiğe tıkla: ucu tıkladığın yerde"],
      ["ok-asagi", "Aşağı ok işareti", null, "Grafiğe tıkla: ucu tıkladığın yerde"],
    ],
    notlar: [
      ["metin", "Metin", "X", "Grafiğe tıkla ve yaz · Çift tık: düzenle"],
      ["fiyat-etiketi", "Fiyat etiketi", null, "Grafiğe tıkla: o noktanın fiyatı yazar"],
      ["bayrak", "Bayrak", null, "Grafiğe tıkla: direğin dibi tıkladığın yerde"],
      ["balon", "Balon", null, "İki tık: hedef nokta ve balon kutusu · Çift tık: metin"],
      ["not", "Not", null, "Grafiğe tıkla · Üstüne gelince ya da seçilince metin açılır · Çift tık: düzenle"],
      ["fiyat-notu", "Fiyat notu", null, "İki tık: fiyat noktası ve not kutusu · Çift tık: not"],
      ["tabela", "Tabela", null, "Grafiğe tıkla: direğin dibi tıkladığın yerde · Çift tık: metin"],
      ["simge", "Simge", null, "Grafiğe tıkla · Çubuktan 12 vektör işaretten birini seç"],
    ],
  }, "kategori menüleri: bölümler, satırlar, kısayollar, açıklamalar");
  t.esit(await s.calistir(() => {
    const kayitli = Object.keys(cizim.turler).sort();
    const menude = [...new Set([...document.querySelectorAll("#araclar [data-arac]")].map((b) => b.dataset.arac))].filter((a) => a !== "imlec" && a !== "silgi").sort();
    return menude.join() === kayitli.join();
  }), true, "kayıtlı her araç sütunda ya da bir menüde, fazlası yok");
  t.esit(await s.calistir(() => { const a = document.querySelector("#araclar"), c = document.querySelector("#hepsini-sil"); return Math.round(a.getBoundingClientRect().bottom - c.getBoundingClientRect().bottom) <= 8; }), true, "çöp sütunun en altında");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#araclar .arac[data-arac]")].map((b) => !!b.querySelector("svg") && b.getAttribute("aria-label") === b.dataset.ipucu).every(Boolean)), true, "her araç düğmesinde simge ve erişilebilir ad");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#araclar .arac-satir")].map((b) => !!b.querySelector("svg[aria-hidden]") && b.getAttribute("role") === "menuitemradio" &&
    b.getAttribute("aria-checked") === String(b.dataset.arac === cizim.arac) && b.querySelector(".arac-satir-ad").textContent.trim().length > 0 &&
    (!b.querySelector(".arac-satir-tus") || b.querySelector(".arac-satir-tus").getAttribute("aria-hidden") === "true")).every(Boolean)), true,
    "her menü satırında simge, adı (erişilebilir ad), menuitemradio ve seçili mi bilgisi; görünen kısayol okunmaz (aria-keyshortcuts'ta)");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#araclar .arac-ac")].map((b) => {
    const m = document.getElementById(b.getAttribute("popovertarget"));
    return !!m && m.hasAttribute("popover") && m.getAttribute("role") === "menu" && b.getAttribute("aria-haspopup") === "menu" && b.getAttribute("aria-label") === m.getAttribute("aria-label") &&
      b.closest(".arac-grup") === m.closest(".arac-grup");
  }).every(Boolean)), true, "her kategorinin oku kendi menüsünü açar, adı menünün adı");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#kisayollar > div")].map((d) => [d.querySelector("kbd").textContent, d.querySelector("span").textContent])), [
    ["T", "Trend çizgisi"], ["Y", "Yatay çizgi"], ["J", "Yatay ışın"], ["V", "Dikey çizgi"], ["C", "Artı çizgi"], ["K", "Dikdörtgen"], ["P", "Polyline"], ["F", "Fibonacci düzeltme"], ["A", "Çapalı VWAP"],
    ["H", "Hacim profili (sabit aralık)"], ["U", "Market profile (sabit aralık)"], ["M", "Ölçüm"], ["X", "Metin"], ["B", "Fırça"],
    ["L", "Long pozisyon"], ["S", "Short pozisyon"], ["Esc", "İmleç / vazgeç"], ["R", "Replay: başlangıç seç"],
    ["→", "Sonraki mum"], ["←", "Bir mum geri"], ["Boşluk", "Oynat / durdur"], ["+ / −", "Oynatma hızı"], ["Enter", "Polyline'ı bitir"],
    ["Ctrl+C / Ctrl+V", "Çizimi kopyala / yapıştır"], ["Ctrl+D", "Seçili çizimi çoğalt"],
    ["Ctrl+sürükle", "Çizimi kopyalayarak taşı"], ["Shift", "İki noktalı çizgiyi 0°, 45° veya 90° açıya oturt"], ["Delete", "Seçili çizimi sil"],
    ["Ctrl+Z / Ctrl+Y", "Çizimde geri al / ileri al"], ["Ctrl+Alt+H", "Çizimleri gizle / göster"],
  ], "yardımdaki kısayol listesi");
  let h = await hal();
  t.esit([h.arac, h.kaydirma, await aracDugmesi("imlec")], ["imlec", true, true], "açılışta imleç seçili, grafik kaydırılabilir");
  // İpucu: araç düğmesinin sağında, tuşuyla.
  let k = await s.kutu('#araclar [data-arac="kutu"]');
  await s.fare("mouseMoved", k.ox, k.oy);
  await s.kare();
  t.esit(await s.calistir(() => { const el = document.querySelector("#ipucu"); return [el.hidden, el.textContent, el.getBoundingClientRect().left > document.querySelector('#araclar [data-arac="kutu"]').getBoundingClientRect().right]; }),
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
  t.esit(await cubuk(), ["Yatay çizgi", ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]], "seçili çizim çubuğu: yatay çizgi");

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
  t.esit(await cubuk(), ["Dikdörtgen", ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]], "seçili çizim çubuğu: dikdörtgen");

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
  t.esit(await cubuk(), ["Fibonacci", ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]], "seçili çizim çubuğu: Fibonacci (Ayarlar düğmesiyle)");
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
  t.esit(await cubuk(), ["Polyline", ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]], "seçili çizim çubuğu: polyline");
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
  t.esit(await cubuk(), ["Çapalı VWAP", ["Kopyala", "Kilitle", "Çizim sırası", "Ayarlar", "Sil"]], "seçili çizim çubuğu: çapalı VWAP");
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
  // Tur 51: boş yerde sağ tık menüyü açar; Görünüm ayarları satırı grafik ayarlarını açar; Esc kapatır.
  t.esit(await s.calistir(() => !!document.querySelector(".sag-menu-kutu")), true, "boş yerde sağ tık menüyü açar");
  await s.ogeyeTikla('[data-sag-menu="gorunum"]');
  await s.kare(2);
  t.esit(await s.calistir(() => !!document.querySelector(".ga-pencere")), true, "Görünüm ayarları satırı grafik ayarlarını açar");
  await s.tus("Escape");
  await s.kare(2);
  // Çubuktaki Sil.
  o = await ortasi(F2);
  await s.tikla(o.x, o.y);
  t.esit((await hal()).secili, F2.id, "Fibonacci'nin alanına tıklanınca seçilir");
  await s.ogeyeTikla('#cizim-ayar [data-cubuk="sil"]');
  l = await liste();
  t.esit([l.length, l.some((x) => x.id === F2.id), await cubuk()], [6, false, null], "çubuktaki Sil seçili çizimi siler");
  t.esit(s.diyaloglar, [], "tek çizim silerken onay sorulmaz");

  // ─── Kısayollar ────────────────────────────────────────────────────────────
  for (const [tus, arac] of [["y", "yatay"], ["p", "polyline"], ["k", "kutu"], ["f", "fib"], ["a", "avwap"], ["h", "hacim-araligi"], ["l", "long"], ["s", "short"]]) {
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

  // ─── Favori araçlar ────────────────────────────────────────────────────────
  const okaTikla = async (grup) => { const ok = await s.kutu(`[popovertarget="arac-menu-${grup}"]`); await s.tikla(ok.ox, ok.oy); await s.kare(2); };
  await okaTikla("cizgiler");
  await s.ogeyeTikla('#arac-menu-cizgiler [data-favori-arac="trend"]');
  await s.kare(1);
  t.esit(await s.calistir(() => ayar.aracFavori), { araclar: ["trend"], goster: false }, "yıldız favori ekler, sütun varsayılan kapalı");
  t.esit(await s.calistir(() => !!document.querySelector('#araclar [data-grup="favoriler"]')), false, "izin verilmeden Favoriler kategorisi sütunda çıkmaz");
  await s.ogeyeTikla('#arac-menu-cizgiler [data-favori-goster]');
  await s.kare(1);
  t.esit(await s.calistir(() => [document.querySelector("#araclar").firstElementChild?.dataset?.grup, ayar.aracFavori]),
    ["favoriler", { araclar: ["trend"], goster: true }], "Favorileri sütunda göster en üstte Favoriler kategorisini açar");
  await s.tus("Escape");
  await yenile(s);
  t.esit(await s.calistir(() => [document.querySelector("#araclar").firstElementChild?.dataset?.grup, ayar.aracFavori]),
    ["favoriler", { araclar: ["trend"], goster: true }], "favoriler ve sütun tercihi yenilemede korunur");
  await okaTikla("cizgiler");
  await s.ogeyeTikla('#arac-menu-cizgiler [data-favori-arac="trend"]');
  await s.kare(1);
  t.esit(await s.calistir(() => [!!document.querySelector('#araclar [data-grup="favoriler"]'), ayar.aracFavori ?? null]),
    [false, null], "son favori kaldırılınca Favoriler kategorisi kaybolur ve ayar temizlenir");
  await s.tus("Escape");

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

  // ─── Fibonacci varsayılanı ─────────────────────────────────────────────────
  // Ayar penceresi (çizim başına stil, sekmeler, şablonlar) test/takimlar/fib.test.js'te sınanır. Burada yalnızca
  // önceki sürümden gelen alanlar: varsayılan seviyeler, renkler ve dört seçenek aynı kalmalı (stil yeni alanlarla
  // genişledi; onlar fib takımında).
  const VARSAYILAN = {
    seviyeler: FIB_SEVIYELER,
    fiyat: true, dolgu: true, uzat: false, ters: false,
  };
  t.esit(await s.calistir(() => { const a = fibAyar(); return JSON.parse(JSON.stringify({ seviyeler: a.seviyeler, fiyat: a.fiyat, dolgu: a.dolgu, uzat: a.uzat, ters: a.ters })); }), VARSAYILAN,
    "Fibonacci varsayılanı: düzeltme seviyeleri açık, uzatmalar kapalı (renkler Masa paletinde)");
  t.esit(await s.calistir(() => fibSeviyeleri()), FIB_SEVIYELER.filter((x) => x.acik).map((x) => [x.d, x.renk]), "açık seviyeler küçükten büyüğe");
  t.esit(await s.calistir((id) => { const c = cizim.depo[durum.parite].find((x) => x.id === id); return [fibFiyati(c, 0) === c.n[1].p, fibFiyati(c, 1) === c.n[0].p]; }, F1.id), [true, true], "1 ilk noktada, 0 ikinci noktada");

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
  t.esit(await gorunur(s, "#cizim-ayar"), false, "çizim kalmayınca ayarlar gizli (ikinci satırda bilgi satırı)");

  t.esit(s.hatalar, [], "sayfada hata yok");
};

const depoOkuCizim = (s) => s.calistir((a) => JSON.parse(localStorage.getItem(a)), DEPO.cizim);
