"use strict";

// Replay ekranının çatısı: parite/zaman dilimi, replay'i başlatma ve bitirme, ilerleme, oynatma,
// geleceğin sızmaması, Tarihe git, oturum özeti, konumun yenilemede korunması, tema, ipucu.
const { DEPO, ac, yenile, veriBekle, depoYaz, sec, degerYaz, bildirimler, gorunur, metin } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t);
  const g = await s.kutu("#grafik");

  // Grafiğe verilen dilim (pencere) ile durum'un tutarlılığı.
  const pencere = () => s.calistir(() => {
    const d = mumSerisi.data();
    return { adet: d.length, ilk: d[0].time, son: d.at(-1).time, ofset: durum.ofset, bitis: durum.bitis, i: durum.i, n: durum.mumlar.length,
             ilkT: durum.mumlar[durum.ofset][0], sonT: durum.mumlar[durum.bitis][0] };
  });
  const pencereTutarli = async (ad) => {
    const p = await pencere();
    t.dogru(p.adet === p.bitis - p.ofset + 1 && p.ilk === p.ilkT && p.son === p.sonT && p.bitis <= p.i, `${ad}: grafikteki mumlar = pencere (${JSON.stringify(p)})`);
    return p;
  };
  // Ekranın ortasındaki mumun açılış anı.
  const ekranOrtasi = () => s.calistir(() => {
    const r = gorunenDizi();
    return durum.mumlar[Math.max(0, Math.min(durum.i, Math.round((r.from + r.to) / 2)))][0];
  });
  const indeks = (zaman) => s.calistir((z) => durum.mumlar.findIndex((m) => m[0] === z), zaman);
  const mumX = async (j) => Math.round(g.x + (await s.calistir((j) => diziX(j), j)));
  // Tarih kutusunu açar (açıksa dokunmaz: düğme aç/kapa çalışır).
  const tarihAc = async () => {
    if (!(await s.calistir(() => document.querySelector("#tarih-menu").matches(":popover-open")))) await s.ogeyeTikla("#tarih-ac");
  };
  // Alt şerit (Masa): hep görünür; replay açıkken oynatma düğmeleri etkin.
  const oynatmaAcik = () => s.calistir(() => document.querySelector("#serit").dataset.durum === "acik" && !document.querySelector("#oynat").disabled && !document.querySelector("#replay-bitir").disabled);
  // Zaman dilimi düğmesine tıklar. Sonra odağı düğmeden alır (kullanıcının grafiğe dönmesi gibi): odak
  // düğmede kalırsa → ve harf tuşları ona gider (tarayıcının radyo düğmesi davranışı), kısayol olarak çalışmaz.
  const zdSec = async (zd) => {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await veriBekle(s, await s.calistir(() => durum.parite), zd);
    await s.calistir(() => document.activeElement.blur());
  };

  // ─── Açılış ────────────────────────────────────────────────────────────────
  t.esit(await s.calistir(() => [durum.parite, durum.zd, durum.replay, durum.secim]), ["BTCUSDT", "4h", false, false], "ilk açılış: BTCUSDT 4h, replay kapalı");
  let p = await pencereTutarli("açılış");
  t.dogru(p.i === p.n - 1 && p.bitis === p.i, "replay kapalıyken son mum açık ve grafikte");
  t.esit([await gorunur(s, "#serit"), await oynatmaAcik()], [true, false], "replay kapalıyken şerit görünür ama oynatma düğmeleri pasif");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#zd-secici input")].map((e) => [e.value, e.checked])),
    [["15m", false], ["30m", false], ["1h", false], ["90m", false], ["2h", false], ["4h", true], ["6h", false], ["12h", false], ["1D", false], ["1W", false]], "zaman dilimi düğmeleri");
  t.esit(await s.calistir(() => [...document.querySelectorAll("#parite option")].map((e) => e.value)), ["BTCUSDT", "ETHUSDT", "SOLUSDT", "EURUSD", "GBPUSD", "XAUUSD", "NAS100", "DXY"], "parite listesi (Tur 29: EURUSD, Tur 35: DXY, Tur 39: GBPUSD, XAUUSD, NAS100)");

  // ─── Zaman dilimi ve parite (replay kapalı): ekranın ortası korunur ────────
  let orta = await ekranOrtasi();
  await zdSec("1h");
  t.esit(await s.calistir(() => [durum.zd, durum.replay]), ["1h", false], "1h'e geçildi");
  t.dogru(Math.abs((await ekranOrtasi()) - orta) <= 4 * 3600, "zaman dilimi değişince ekranın ortası aynı anda kalır");
  p = await pencereTutarli("1h");
  t.dogru(p.i === p.n - 1, "1h: replay kapalı, son mum açık");
  t.esit(await s.calistir(() => document.querySelector('#zd-secici input[value="1h"]').checked), true, "1h düğmesi seçili");

  orta = await ekranOrtasi();
  await sec(s, "#parite", "ETHUSDT");
  await veriBekle(s, "ETHUSDT", "1h");
  t.esit(await s.calistir(() => [durum.parite, durum.zd, document.querySelector("#parite").value]), ["ETHUSDT", "1h", "ETHUSDT"], "parite değişti");
  t.dogru(Math.abs((await ekranOrtasi()) - orta) <= 2 * 3600, "parite değişince ekranın ortası aynı anda kalır");
  await pencereTutarli("ETHUSDT 1h");

  // Yenileme (replay kapalı): parite ve zaman dilimi korunur.
  await yenile(s);
  t.esit(await s.calistir(() => [durum.parite, durum.zd, durum.replay]), ["ETHUSDT", "1h", false], "yenilemede parite ve zaman dilimi korunur (replay kapalı)");
  t.dogru(await s.calistir(() => durum.i === durum.mumlar.length - 1), "yenilemeden sonra son mum açık");

  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "1h");
  await zdSec("4h");

  // ─── Tarihe git (replay kapalı) ────────────────────────────────────────────
  await s.ogeyeTikla("#tarih-ac");
  t.esit(await s.calistir(() => document.querySelector("#tarih-menu").matches(":popover-open")), true, "takvim düğmesi tarih kutusunu açar");
  t.esit(await s.calistir(() => [document.querySelector("#baslangic").min, document.querySelector("#baslangic").max === new Date(durum.mumlar.at(-1)[0] * 1000).toISOString().slice(0, 10)]),
    [await s.calistir(() => new Date(durum.mumlar[0][0] * 1000).toISOString().slice(0, 10)), true], "tarih kutusunun sınırları verinin ilk ve son günü");
  await degerYaz(s, "#baslangic", "2023-06-15");
  await s.ogeyeTikla("#git");
  await s.kare(4);
  let hedef = await indeks(Date.UTC(2023, 5, 14, 20) / 1000); // kapanışı 15.06.2023 00:00 olan mum
  let r = await s.calistir(() => gorunenDizi());
  t.yakin((r.from + r.to) / 2, hedef, 1, "Git: grafik o günü ortalar");
  t.esit(await s.calistir(() => document.querySelector("#tarih-menu").matches(":popover-open")), false, "Git'ten sonra tarih kutusu kapanır");
  p = await pencereTutarli("Git'ten sonra");
  t.dogru(p.ofset <= hedef && hedef <= p.bitis, "Git: pencere o güne taşındı");
  // Kutudayken Enter da Git'e basar.
  await tarihAc();
  await degerYaz(s, "#baslangic", "2022-03-01");
  await s.calistir(() => document.querySelector("#baslangic").focus());
  await s.tus("Enter");
  await s.kare(4);
  hedef = await indeks(Date.UTC(2022, 1, 28, 20) / 1000);
  r = await s.calistir(() => gorunenDizi());
  t.yakin((r.from + r.to) / 2, hedef, 1, "tarih kutusunda Enter = Git");
  await tarihAc();
  await degerYaz(s, "#baslangic", "2023-06-15");
  await s.ogeyeTikla("#git");
  await s.kare(4);
  t.esit(await s.calistir(() => document.querySelector("#tarih-menu").matches(":popover-open")), false, "tarih kutusu kapalı");

  // ─── Replay'i başlatma ─────────────────────────────────────────────────────
  const T0 = Date.UTC(2023, 5, 10) / 1000; // 10.06.2023 00:00 UTC mumu
  const j0 = await indeks(T0);
  await s.tus("r");
  t.esit(await s.calistir(() => [durum.secim, durum.replay, document.querySelector("#replay-sec").classList.contains("aktif"), document.querySelector("#grafik").style.cursor]),
    [true, false, true, "col-resize"], "R başlangıç seçimini açar");
  await s.tus("Escape");
  t.esit(await s.calistir(() => [durum.secim, document.querySelector("#replay-sec").classList.contains("aktif"), document.querySelector("#grafik").style.cursor]),
    [false, false, ""], "Esc seçimden vazgeçer");
  await s.ogeyeTikla("#replay-sec");
  t.esit(await s.calistir(() => durum.secim), true, "Replay düğmesi de seçimi açar");
  // Sürüklemek seçmez, grafiği kaydırır.
  const y0 = Math.round(g.y + g.h * 0.4);
  r = await s.calistir(() => gorunenDizi());
  await s.surukle(g.x + 500, y0, g.x + 620, y0);
  await s.kare(3);
  t.esit(await s.calistir(() => [durum.secim, durum.replay]), [true, false], "seçim sırasında sürüklemek replay'i başlatmaz");
  t.dogru((await s.calistir(() => gorunenDizi())).from < r.from - 3, "seçim sırasında sürüklemek grafiği kaydırır");
  await s.tikla(await mumX(j0), y0);
  await s.kare(3);
  t.esit(await s.calistir(() => [durum.replay, durum.secim, durum.i]), [true, false, j0], "tıklanan mumda replay başlar");
  p = await pencereTutarli("replay başladı");
  t.dogru(p.bitis === j0 && p.son === T0, "grafiğe verilen son mum tıklanan mum; sonrası verilmedi");
  r = await s.calistir(() => gorunenDizi());
  t.yakin(r.to, j0 + 15, 1e-6, "son açık mum sağda, önünde 15 mum boşluk");
  t.esit(await oynatmaAcik(), true, "replay açıkken şeritteki oynatma düğmeleri etkin");
  t.esit(await metin(s, "#anlik-zaman"), "10.06.2023 00:00", "replay saati (açılış anı, UTC)");
  t.esit(await s.calistir(() => document.querySelector("#replay-sec").classList.contains("aktif")), true, "replay açıkken Replay düğmesi mavi");
  t.esit(await s.calistir(() => document.querySelector("#baslangic").value), "2023-06-10", "tarih kutusu replay gününü gösterir");

  // ─── İlerleme ──────────────────────────────────────────────────────────────
  await s.tus("ArrowRight");
  t.esit(await s.calistir(() => [durum.i, durum.bitis, mumSerisi.data().at(-1).time]), [j0 + 1, j0 + 1, T0 + 14400], "→ bir mum açar ve grafiğe ekler");
  t.esit(await metin(s, "#anlik-zaman"), "10.06.2023 04:00", "replay saati ilerler");
  await s.ogeyeTikla("#sonraki");
  t.esit(await s.calistir(() => durum.i), j0 + 2, "Sonraki mum düğmesi bir mum açar");
  await pencereTutarli("iki mum sonra");

  // ─── Oynat / durdur ────────────────────────────────────────────────────────
  await s.calistir(() => { const h = document.querySelector("#hiz"); h.value = "4"; h.dispatchEvent(new Event("input", { bubbles: true })); }); // 8×
  await s.tus(" ");
  t.esit(await s.calistir(() => document.querySelector("#oynat").dataset.oynuyor), "1", "Boşluk oynatır (düğme durdur simgesine döner)");
  await s.bekleKosul((j) => durum.i >= j + 5, { ad: "oynatma ilerliyor" }, j0);
  await s.tus(" ");
  const durdugu = await s.calistir(() => durum.i);
  t.esit(await s.calistir(() => document.querySelector("#oynat").dataset.oynuyor), "0", "Boşluk durdurur");
  await s.bekle(400);
  t.esit(await s.calistir(() => durum.i), durdugu, "durdurulunca mum açılmaz");
  await s.ogeyeTikla("#oynat");
  await s.bekleKosul((j) => durum.i > j, { ad: "düğmeyle oynatma" }, durdugu);
  await s.tus("ArrowRight");
  t.esit(await s.calistir(() => document.querySelector("#oynat").dataset.oynuyor), "0", "→ oynatmayı durdurur");
  await pencereTutarli("oynatmadan sonra");

  // ─── Gelecek sızmıyor: replay'de zaman dilimi değişimi ─────────────────────
  // Grafikteki bütün serilerin (mum, hacim, göstergeler) son noktasının kapanışı replay saatini geçmemeli.
  const sizinti = async (ad, saat) => {
    const d = await s.calistir(() => ({
      sonlar: grafik.panes().flatMap((pn) => pn.getSeries()).map((sr) => sr.data().at(-1)?.time ?? null),
      sure: ZD[durum.zd], i: durum.i, bitis: durum.bitis, kapanis: replaySaati(), n: durum.mumlar.length,
    }));
    t.dogru(d.sonlar.length >= 2 && d.sonlar.every((z) => z == null || z + d.sure <= saat), `${ad}: hiçbir serinin son noktası replay saatini geçmiyor (${JSON.stringify(d)}, saat ${saat})`);
    t.dogru(d.bitis <= d.i && d.kapanis <= saat && d.i < d.n - 1, `${ad}: açık son mumun kapanışı replay saatini geçmiyor`);
    return d;
  };
  let saat = await s.calistir(() => replaySaati());
  await zdSec("15m");
  let d = await sizinti("4h → 15m", saat);
  t.esit(d.kapanis, saat, "15m'de replay saati aynı (o anda kapanan 15m mumu var)");
  for (let k = 0; k < 3; k++) await s.tus("ArrowRight");
  saat = await s.calistir(() => replaySaati()); // artık 4h ve 1h mumlarının ortasında bir an
  t.esit(saat, d.kapanis + 3 * 900, "15m'de üç mum ilerlendi");
  for (const zd of ["1h", "4h", "1D"]) {
    await zdSec(zd);
    d = await sizinti(`15m → ${zd}`, saat);
    t.dogru(saat - d.kapanis < d.sure, `${zd}: kapanmış son mum açık (bir öncekinde kalınmadı)`);
    await pencereTutarli(zd);
  }
  await sec(s, "#parite", "ETHUSDT");
  await veriBekle(s, "ETHUSDT", "1D");
  await sizinti("parite değişimi", saat);
  await sec(s, "#parite", "BTCUSDT");
  await veriBekle(s, "BTCUSDT", "1D");
  await zdSec("4h");
  await sizinti("4h'e dönüş", saat);

  // ─── Yenileme (replay açık): aynı replay saati ─────────────────────────────
  const onceki = await s.calistir(() => [durum.parite, durum.zd, durum.replay, durum.i, replaySaati()]);
  await yenile(s);
  t.esit(await s.calistir(() => [durum.parite, durum.zd, durum.replay, durum.i, replaySaati()]), onceki, "yenilemede replay aynı mumda sürer");
  await sizinti("yenilemeden sonra", onceki[4]);
  t.esit(await oynatmaAcik(), true, "yenilemeden sonra oynatma düğmeleri etkin");

  // ─── Tarihe git (replay açık): ileri gidilmez, geri gidilir ────────────────
  r = await s.calistir(() => gorunenDizi());
  await tarihAc();
  await degerYaz(s, "#baslangic", "2023-12-01");
  await s.ogeyeTikla("#git");
  await s.kare(3);
  t.dogru((await bildirimler(s)).some((b) => b.includes("ileriye gidilemez")), "replay'de ileri tarihe gidilmez, uyarı çıkar");
  t.esit(await s.calistir(() => gorunenDizi()), r, "ileri tarih istenince görünüm değişmez");
  await degerYaz(s, "#baslangic", "2021-05-20");
  await s.ogeyeTikla("#git");
  await s.kare(4);
  hedef = await indeks(Date.UTC(2021, 4, 19, 20) / 1000);
  r = await s.calistir(() => gorunenDizi());
  t.yakin((r.from + r.to) / 2, hedef, 1, "replay'de geri tarihe gidilir");
  await sizinti("geri gidince", onceki[4]);
  t.esit(await s.calistir(() => durum.i), onceki[3], "Git replay konumunu değiştirmez");
  // → basınca yeni mum açılır; pencere uzaktayken de sızıntı olmaz.
  await s.tus("ArrowRight");
  t.esit(await s.calistir(() => durum.i), onceki[3] + 1, "geriye bakarken → yine bir mum açar");
  await sizinti("geriye bakarken ilerleyince", onceki[4] + 14400);

  // ─── Yeni başlangıç (geriye) ───────────────────────────────────────────────
  await s.ogeyeTikla("#baslangic-sec");
  t.esit(await s.calistir(() => [durum.secim, durum.replay]), [true, true], "Başlangıç seç: replay içinde yeni seçim");
  const j1 = hedef - 10;
  await s.tikla(await mumX(j1), y0);
  await s.kare(3);
  t.esit(await s.calistir(() => [durum.replay, durum.secim, durum.i, durum.bitis]), [true, false, j1, j1], "geriye yeni başlangıç seçildi");
  await sizinti("yeni başlangıç", await s.calistir(() => replaySaati()));

  // ─── Bitir ─────────────────────────────────────────────────────────────────
  const bitisOncesi = await s.calistir(() => durum.mumlar[durum.i][0]);
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay && durum.i === durum.mumlar.length - 1, { ad: "Bitir" });
  await s.kare(4);
  t.esit(await oynatmaAcik(), false, "Bitir: oynatma düğmeleri pasif");
  t.esit(await s.calistir(() => document.querySelector("#replay-sec").classList.contains("aktif")), false, "Bitir: Replay düğmesi söner");
  t.dogru(Math.abs((await ekranOrtasi()) - bitisOncesi) <= 2 * 14400, "Bitir: ekran replay'in kaldığı yerde durur");
  p = await pencereTutarli("Bitir'den sonra");
  await s.tus("ArrowRight");
  t.dogru((await bildirimler(s)).some((b) => b.includes("Önce Replay'e bas")), "replay kapalıyken → uyarır");
  t.esit(await s.calistir(() => durum.i === durum.mumlar.length - 1), true, "replay kapalıyken → mum açmaz");

  // ─── Eski konum kaydı: "replay" alanı yoksa replay açık sayılır ────────────
  await depoYaz(s, { [DEPO.konum]: { parite: "BTCUSDT", zd: "1h", saat: Date.UTC(2024, 0, 10) / 1000 } });
  await yenile(s);
  t.esit(await s.calistir(() => [durum.zd, durum.replay, replaySaati()]), ["1h", true, Date.UTC(2024, 0, 10) / 1000], "eski konum kaydı (replay alanı yok) replay'de açılır");
  // Bozuk konum kaydı: varsayılana düşer.
  await depoYaz(s, { [DEPO.konum]: "{yarım" });
  await yenile(s);
  t.esit(await s.calistir(() => [durum.parite, durum.zd, durum.replay]), ["BTCUSDT", "4h", false], "bozuk konum kaydında sayfa varsayılanla açılır");

  // ─── Oturum özeti ──────────────────────────────────────────────────────────
  const oturumYazisi = () => s.calistir(() => ["sayi", "oran", "net"].map((a) => document.querySelector(`[data-oturum="${a}"]`).textContent));
  t.esit(await oturumYazisi(), ["0", "—", "0,00R"], "boş oturum");
  // Bir kazanan (+2R) ve bir kaybeden (−1R) işlem: 2 işlem, %50, +1,00R (maliyet yok).
  const islemler = [
    { id: "a", yon: "long", giris: 100, stop: 90, hedef: 120, cikis: 120 },
    { id: "b", yon: "short", giris: 200, stop: 210, hedef: 180, cikis: 210 },
  ];
  await depoYaz(s, { [DEPO.oturum]: { islemler }, [DEPO.konum]: { parite: "BTCUSDT", zd: "4h", replay: true, saat: Date.UTC(2024, 0, 10) / 1000 } });
  await yenile(s);
  t.esit(await oturumYazisi(), ["2", "%50", "+1,00R"], "oturum özeti depodan gelir: sayı, kazanma oranı, toplam net R");
  t.esit(await s.calistir(() => document.querySelector('[data-oturum="net"]').dataset.isaret), "arti", "artı net R kazanç renginde");
  await s.tus("ArrowRight");
  await zdSec("1h");
  t.esit(await oturumYazisi(), ["2", "%50", "+1,00R"], "ilerlemek ve zaman dilimi değiştirmek oturumu bitirmez");
  // Yeni başlangıç = yeni oturum.
  await s.tus("r");
  await s.tikla(Math.round(g.x + g.w * 0.5), y0);
  await s.kare(3);
  t.esit(await s.calistir(() => durum.replay && !durum.secim), true, "yeni başlangıç seçildi");
  t.esit(await oturumYazisi(), ["0", "—", "0,00R"], "yeni başlangıç oturumu sıfırlar");
  const sifir = await s.calistir((a) => JSON.parse(localStorage.getItem(a)), DEPO.oturum);
  t.esit([sifir.islemler, sifir.baslangic === (await s.calistir(() => durum.mumlar[durum.i][0]))], [[], true], "sıfırlanan oturum depoya yazılır (başlangıç mumuyla)");
  // Bitir de sıfırlar.
  await depoYaz(s, { [DEPO.oturum]: { islemler } });
  await yenile(s);
  t.esit(await oturumYazisi(), ["2", "%50", "+1,00R"], "oturum yenilemede korunur");
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay, { ad: "Bitir" });
  t.esit(await oturumYazisi(), ["0", "—", "0,00R"], "Bitir oturumu sıfırlar");

  // ─── Tema ──────────────────────────────────────────────────────────────────
  const zemin = () => s.calistir(() => [document.documentElement.dataset.theme, grafik.options().layout.background.color, mumSerisi.options().upColor]);
  await s.tema(false);
  await s.kare(3);
  t.esit(await zemin(), ["light", "#ffffff", "#089981"], "açık tema (Masa: zemin, yükselen mum yeşil)");
  await s.tema(true);
  await s.bekle(50);
  await s.kare(3);
  t.esit(await zemin(), ["dark", "#131313", "#26a69a"], "koyu tema grafiğe de uygulanır (yükselen mum yeşil)");
  await s.tema(false);
  await s.bekle(50);
  await s.kare(3);

  // ─── İpucu ve açılır menüler ───────────────────────────────────────────────
  const k = await s.kutu("#replay-sec");
  await s.fare("mouseMoved", k.ox, k.oy);
  await s.kare();
  t.esit(await gorunur(s, "#ipucu"), true, "düğmenin üstüne gelince ipucu görünür");
  t.esit(await metin(s, "#ipucu"), "ReplayRGrafikte başlangıç mumunu seç", "ipucu: ad, tuş, açıklama");
  await s.fare("mouseMoved", g.x + 300, g.y + 300);
  await s.kare();
  t.esit(await gorunur(s, "#ipucu"), false, "düğmeden çıkınca ipucu kalkar");
  // Esc açık menüyü kapatır, başka bir şeye dokunmaz.
  await s.tus("r");
  await s.ogeyeTikla('[popovertarget="yardim"]');
  t.esit(await s.calistir(() => document.querySelector("#yardim").matches(":popover-open")), true, "? yardımı açar");
  await s.tus("Escape");
  t.esit(await s.calistir(() => [document.querySelector("#yardim").matches(":popover-open"), durum.secim]), [false, true], "Esc yalnızca açık menüyü kapatır (başlangıç seçimi sürer)");
  await s.tus("Escape");
  t.esit(await s.calistir(() => durum.secim), false, "ikinci Esc seçimi bırakır");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
