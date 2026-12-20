"use strict";

// Göstergeler: VWAP ve Rolling VWAP değerleri (kaba kuvvetle hesaplananla aynı), aç/kapa, dönem ve
// pencere seçimi, artımlı hesap = baştan hesap, pencere kayınca ve replay kapalıyken değerler.
const { DEPO, replayKonumu, ac, yenile, veriBekle, degerYaz, metin } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const GUN = 86400;

  // ─── Kaba kuvvet (sayfadaki hesaptan bağımsız yazıldı) ─────────────────────
  // VWAP: k. mumun dönemindeki (UTC gün / pazartesiden hafta / ay) ilk mumdan k'ye kadar Σ(tipik × hacim) ÷ Σ hacim.
  const kabaVwap = (k, capa) => s.calistir((k, capa) => {
    const m = durum.mumlar;
    const donem = (sn) => {
      const d = new Date(sn * 1000);
      if (capa === "gun") return d.toISOString().slice(0, 10);
      if (capa === "ay") return d.toISOString().slice(0, 7);
      const pazartesi = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)));
      return pazartesi.toISOString().slice(0, 10);
    };
    let b = k;
    while (b > 0 && donem(m[b - 1][0]) === donem(m[k][0])) b--;
    let pv = 0, v = 0;
    for (let j = b; j <= k; j++) { const tipik = (m[j][2] + m[j][3] + m[j][4]) / 3; pv += tipik * m[j][5]; v += m[j][5]; }
    return { deger: pv / v, ilk: b === k };
  }, k, capa);
  // Rolling VWAP: k'den geriye; bir mum, pencerede 10'dan az mum varsa ya da k'nin açılışına uzaklığı
  // pencereden kısaysa penceredir.
  const kabaRvwap = (k, pencere) => s.calistir((k, P) => {
    const m = durum.mumlar;
    let b = k;
    while (b > 0 && (k - (b - 1) + 1 <= 10 || m[k][0] - m[b - 1][0] < P)) b--;
    let pv = 0, v = 0;
    for (let j = b; j <= k; j++) { const tipik = (m[j][2] + m[j][3] + m[j][4]) / 3; pv += tipik * m[j][5]; v += m[j][5]; }
    return pv / v;
  }, k, pencere);

  // Grafikteki serinin k. mumdaki noktası (seriler yalnızca pencerenin dilimini taşır).
  const seriNoktasi = (seri, k) => s.calistir((seri, k) => {
    const n = (seri === "vwap" ? vwapSerisi : rvwapSerisi).data()[k - durum.ofset];
    return n ? { time: n.time, value: n.value, color: n.color ?? null, mum: durum.mumlar[k][0] } : null;
  }, seri, k);
  const seriDurumu = (seri) => s.calistir((seri) => {
    const sr = seri === "vwap" ? vwapSerisi : rvwapSerisi;
    return { gorunur: sr.options().visible, adet: sr.data().length, pencere: durum.bitis - durum.ofset + 1, son: sr.data().at(-1)?.time ?? null, sonMum: durum.mumlar[durum.bitis][0] };
  }, seri);
  const vwapKontrol = async (ad, capa, mumlar) => {
    for (const k of mumlar) {
      const n = await seriNoktasi("vwap", k), b = await kabaVwap(k, capa);
      t.dogru(!!n && n.time === n.mum, `${ad}: VWAP noktası ${k}. mumun zamanında`);
      t.yakin(n?.value, b.deger, 1e-9, `${ad}: VWAP (${capa}) ${k}. mumda kaba kuvvetle aynı`);
    }
  };
  const rvwapKontrol = async (ad, pencere, mumlar) => {
    for (const k of mumlar) {
      const n = await seriNoktasi("rvwap", k);
      t.dogru(!!n && n.time === n.mum, `${ad}: RVWAP noktası ${k}. mumun zamanında`);
      t.yakin(n?.value, await kabaRvwap(k, pencere), 1e-9, `${ad}: RVWAP (${pencere / GUN} gün) ${k}. mumda kaba kuvvetle aynı`);
    }
  };
  const menuAc = async () => {
    if (!(await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")))) await s.ogeyeTikla("#gostergeler");
  };
  const menuKapat = async () => {
    if (await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open"))) await s.tus("Escape");
    await s.calistir(() => { if (typeof pencere !== "undefined") pencere.kapat(); document.activeElement.blur(); });
  };
  const secili = (ad) => s.calistir((ad) => document.querySelector(`[name="${ad}"]:checked`)?.value ?? null, ad);

  // ─── İlk açılış: ikisi de açık; 4h'te VWAP dönemi gün, RVWAP penceresi otomatik (3 gün) ──
  const i0 = await s.calistir(() => durum.i);
  t.esit(await s.calistir(() => [durum.zd, durum.replay, durum.mumlar[durum.i][0]]), ["4h", true, Date.UTC(2024, 0, 9, 20) / 1000], "sahne: 4h, replay, son açık mum 09.01.2024 20:00");
  let d = await seriDurumu("vwap");
  t.dogru(d.gorunur && d.adet === d.pencere && d.son === d.sonMum, `ilk açılışta VWAP açık ve pencerenin tamamında (${JSON.stringify(d)})`);
  d = await seriDurumu("rvwap");
  t.dogru(d.gorunur && d.adet === d.pencere && d.son === d.sonMum, `ilk açılışta Rolling VWAP açık ve pencerenin tamamında (${JSON.stringify(d)})`);
  const ornek = [i0, i0 - 1, i0 - 2, i0 - 5, i0 - 6, i0 - 17, i0 - 100, i0 - 1000];
  await vwapKontrol("ilk açılış", "gun", ornek);
  await rvwapKontrol("ilk açılış", 3 * GUN, ornek);
  // Dönemler arası çizgi kopuk. LWC'de i → i+1 parçası i'nin rengini alır: önceki dönemin SON noktası saydam.
  // 09.01.2024 00:00 mumu günün ilki (i0 − 5); önceki günün son mumu i0 − 6.
  t.esit(await s.calistir((k) => durum.mumlar[k][0], i0 - 5), Date.UTC(2024, 0, 9) / 1000, "i0 − 5 günün ilk mumu");
  t.esit([(await seriNoktasi("vwap", i0 - 6)).color, (await seriNoktasi("vwap", i0 - 5)).color, (await seriNoktasi("vwap", i0 - 4)).color],
    ["transparent", null, null], "önceki dönemin son noktası saydam; yeni dönemin ilk noktası ve sonrası değil");

  await menuAc();
  t.esit(await s.calistir(() => [document.querySelector("#vwap-ac").checked, document.querySelector("#rvwap-ac").checked]), [true, true], "menüde iki anahtar da açık");
  t.esit([await secili("vwap-capa"), await secili("rvwap-pencere")], ["gun", "oto"], "menü: dönem Gün, pencere Otomatik");
  t.esit(await metin(s, "#rvwap-bilgi"), "Son 3 gün (4h için otomatik) · en az 10 mum", "RVWAP açıklaması");

  // ─── Dönem seçimi ──────────────────────────────────────────────────────────
  await s.ogeyeTikla('[name="vwap-capa"][value="hafta"]');
  await s.kare();
  await vwapKontrol("hafta", "hafta", ornek);
  // 08.01.2024 pazartesi: haftanın ilk mumu 08.01 00:00 (i0 − 11).
  t.esit([(await seriNoktasi("vwap", i0 - 12)).color, (await seriNoktasi("vwap", i0 - 11)).color], ["transparent", null], "hafta pazartesi 00:00 UTC'de başlar (önceki haftanın son noktası saydam)");
  t.esit((await kabaVwap(i0 - 11, "hafta")).ilk, true, "kaba kuvvette de haftanın ilk mumu");
  await s.ogeyeTikla('[name="vwap-capa"][value="ay"]');
  await s.kare();
  await vwapKontrol("ay", "ay", ornek);
  await s.ogeyeTikla('[name="vwap-capa"][value="hafta"]');

  // ─── Pencere seçimi ────────────────────────────────────────────────────────
  for (const [secim, gun, bilgi] of [["1", 1, "Son 1 gün · en az 10 mum"], ["7", 7, "Son 7 gün · en az 10 mum"], ["30", 30, "Son 30 gün · en az 10 mum"]]) {
    await s.ogeyeTikla(`[name="rvwap-pencere"][value="${secim}"]`);
    await s.kare();
    await rvwapKontrol(`${gun} gün`, gun * GUN, [i0, i0 - 3, i0 - 50, i0 - 400]);
    t.esit(await metin(s, "#rvwap-bilgi"), bilgi, `${gun} gün: açıklama`);
  }
  await s.ogeyeTikla('[name="rvwap-pencere"][value="7"]');
  await menuKapat();

  // ─── Seçimler yenilemede korunur ───────────────────────────────────────────
  await yenile(s);
  t.esit([await secili("vwap-capa"), await secili("rvwap-pencere")], ["hafta", "7"], "dönem ve pencere seçimi hatırlanır");
  await vwapKontrol("yenilemeden sonra", "hafta", [i0, i0 - 20]);
  await rvwapKontrol("yenilemeden sonra", 7 * GUN, [i0, i0 - 20]);

  // ─── Artımlı = baştan ──────────────────────────────────────────────────────
  // Mum mum ilerleyerek gelinen değerler, aynı mumda sayfa yeniden açılınca baştan hesaplananlarla bit bit aynı.
  const ADIM = 40;
  for (let k = 0; k < ADIM; k++) await s.tus("ArrowRight");
  t.esit(await s.calistir(() => durum.i), i0 + ADIM, `${ADIM} mum ilerlendi`);
  const sonNoktalar = () => s.calistir((n) => ({
    vwap: vwapSerisi.data().slice(-n).map((x) => [x.time, x.value, x.color ?? null]),
    rvwap: rvwapSerisi.data().slice(-n).map((x) => [x.time, x.value]),
  }), ADIM + 5);
  const artimli = await sonNoktalar();
  t.esit(artimli.vwap.at(-1)[0], await s.calistir(() => durum.mumlar[durum.i][0]), "ilerledikçe gösterge noktası eklenir");
  await vwapKontrol("artımlı", "hafta", [i0 + ADIM, i0 + ADIM - 1, i0 + 7, i0 + 1]);
  await rvwapKontrol("artımlı", 7 * GUN, [i0 + ADIM, i0 + ADIM - 1, i0 + 7, i0 + 1]);
  await yenile(s);
  t.esit(await s.calistir(() => durum.i), i0 + ADIM, "yenilemede aynı mum");
  const bastan = await sonNoktalar();
  t.esit(artimli.vwap, bastan.vwap, "VWAP: artımlı hesap = baştan hesap (bit bit)");
  t.esit(artimli.rvwap, bastan.rvwap, "RVWAP: artımlı hesap = baştan hesap (bit bit)");

  // ─── Aç / kapa ─────────────────────────────────────────────────────────────
  await menuAc();
  await s.ogeyeTikla("#vwap-ac");
  await s.kare();
  d = await seriDurumu("vwap");
  t.esit([d.gorunur, d.adet], [false, 0], "VWAP kapatılınca gizlenir ve grafikten boşaltılır");
  t.esit((await seriDurumu("rvwap")).gorunur, true, "öbür gösterge etkilenmez");
  await menuKapat();
  await s.tus("ArrowRight");
  t.esit((await seriDurumu("vwap")).adet, 0, "gizli gösterge ilerlerken de boş kalır");
  await rvwapKontrol("VWAP kapalıyken", 7 * GUN, [i0 + ADIM + 1]);
  await yenile(s);
  d = await seriDurumu("vwap");
  t.esit([d.gorunur, d.adet, await s.calistir(() => document.querySelector("#vwap-ac").checked)], [false, 0, false], "kapalı gösterge yenilemede kapalı kalır");
  t.esit(await s.calistir(() => document.querySelector("#rvwap-ac").checked), true, "açık gösterge yenilemede açık kalır");
  await menuAc();
  await s.ogeyeTikla("#vwap-ac");
  await s.ogeyeTikla("#rvwap-ac");
  await s.kare();
  d = await seriDurumu("vwap");
  t.dogru(d.gorunur && d.adet === d.pencere, "VWAP yeniden açılınca hesaplanıp grafiğe verilir");
  await vwapKontrol("yeniden açınca", "hafta", [i0 + ADIM + 1, i0]);
  d = await seriDurumu("rvwap");
  t.esit([d.gorunur, d.adet], [false, 0], "Rolling VWAP kapatıldı");
  await menuKapat();
  for (let k = 0; k < 3; k++) await s.tus("ArrowRight");
  await vwapKontrol("RVWAP kapalıyken ilerleyince", "hafta", [i0 + ADIM + 4]);
  await menuAc();
  await s.ogeyeTikla("#rvwap-ac");
  await s.kare();
  await menuKapat();
  await rvwapKontrol("yeniden açınca", 7 * GUN, [i0 + ADIM + 4, i0 + ADIM + 3, i0]);

  // ─── Pencere kayınca (replay'de geriye gidince) ────────────────────────────
  await s.ogeyeTikla("#tarih-ac");
  await degerYaz(s, "#baslangic", "2021-05-20");
  await s.ogeyeTikla("#git");
  await s.kare(4);
  const eski = await s.calistir(() => Math.round((gorunenDizi().from + gorunenDizi().to) / 2));
  t.dogru(await s.calistir((k) => k > durum.ofset && k < durum.bitis && durum.bitis < durum.i, eski), "pencere geriye taşındı");
  await vwapKontrol("pencere geride", "hafta", [eski, eski - 30]);
  await rvwapKontrol("pencere geride", 7 * GUN, [eski, eski - 30]);
  d = await seriDurumu("vwap");
  t.dogru(d.adet === d.pencere && d.son === d.sonMum, "VWAP pencereyle birlikte kaydı");
  d = await seriDurumu("rvwap");
  t.dogru(d.adet === d.pencere && d.son === d.sonMum, "RVWAP pencereyle birlikte kaydı");
  // Pencere uzaktayken açılan mumlar: son muma dönünce değerler yine doğru.
  for (let k = 0; k < 3; k++) await s.tus("ArrowRight");
  await yenile(s);
  const i1 = await s.calistir(() => durum.i);
  t.esit(i1, i0 + ADIM + 7, "geriye bakarken de mum açıldı");
  await vwapKontrol("geriden dönünce", "hafta", [i1, i1 - 2]);
  await rvwapKontrol("geriden dönünce", 7 * GUN, [i1, i1 - 2]);

  // ─── Zaman dilimi: dönem zaman dilimi başına, otomatik pencere mum süresine göre ──
  const zdSec = async (zd) => {
    await s.ogeyeTikla(`#zd-secici input[value="${zd}"]`);
    await veriBekle(s, "BTCUSDT", zd);
    await s.calistir(() => { if (typeof pencere !== "undefined") pencere.kapat(); document.activeElement.blur(); });
  };
  await zdSec("1h");
  t.esit([await secili("vwap-capa"), await secili("rvwap-pencere")], ["gun", "7"], "1h: dönem bu zaman diliminin varsayılanı (Gün); pencere seçimi ortak");
  let i = await s.calistir(() => durum.i);
  await vwapKontrol("1h", "gun", [i, i - 30]);
  await rvwapKontrol("1h", 7 * GUN, [i, i - 30]);
  await menuAc();
  await s.ogeyeTikla('[name="rvwap-pencere"][value="oto"]');
  await s.kare();
  t.esit(await metin(s, "#rvwap-bilgi"), "Son 1 gün (1h için otomatik) · en az 10 mum", "1h: otomatik pencere 1 gün");
  await menuKapat();
  await rvwapKontrol("1h otomatik", GUN, [i, i - 30]);
  await zdSec("1D");
  t.esit(await secili("vwap-capa"), "ay", "1D: varsayılan dönem Ay");
  t.esit(await metin(s, "#rvwap-bilgi"), "Son 30,44 gün (1D için otomatik) · en az 10 mum", "1D: otomatik pencere 30,4375 gün");
  i = await s.calistir(() => durum.i);
  await vwapKontrol("1D", "ay", [i, i - 12]);
  await rvwapKontrol("1D otomatik", 30.4375 * GUN, [i, i - 12]);
  await zdSec("15m");
  i = await s.calistir(() => durum.i);
  await vwapKontrol("15m", "gun", [i, i - 50]);
  await rvwapKontrol("15m otomatik", GUN, [i, i - 50]);
  await zdSec("4h");
  t.esit(await secili("vwap-capa"), "hafta", "4h'e dönünce 4h'in dönemi (Hafta) geri gelir");

  // ─── Replay kapalı: bütün veri, son mumda değerler ─────────────────────────
  await s.ogeyeTikla("#replay-bitir");
  await s.bekleKosul(() => !durum.replay && durum.i === durum.mumlar.length - 1, { ad: "Bitir" });
  await s.kare(4);
  // Bitir ekranı replay'in kaldığı yerde bırakır; son mumlar pencerenin içinde olmayabilir. Pencerenin sonuna bakılır.
  const son = await s.calistir(() => durum.bitis);
  await vwapKontrol("replay kapalı", "hafta", [son, son - 10]);
  await rvwapKontrol("replay kapalı", 3 * GUN, [son, son - 10]);

  // ─── Tur 51: Gösterge setleri, lejant modları ve klavye odağı ─────────────
  // Set kaydı: açık + gizli göstergeleri adla kaydet, uygula (yalnız değişen kurulur, ayar 1 kez yazılır).
  await s.calistir(() => {
    gosterge.acKapat("vwap", true);
    gosterge.acKapat("rvwap", true);
    gosterge.gizle("rvwap", true);
    gosterge.acKapat("rsi", true);
    gosterge.acKapat("ema", false);
  });
  await s.kare(2);
  await menuAc();
  await s.ogeyeTikla("#gp-set-dugme");
  await s.kare(1);
  t.esit(await s.calistir(() => [!document.querySelector("#gp-set-menu").hidden, document.querySelector("#gp-set-dugme").getAttribute("aria-expanded")]),
    [true, "true"], "Set menüsü açılır");
  await s.ogeyeTikla("#gp-set-ad");
  await s.yaz("Trend");
  await s.tus("Enter");
  await s.kare(1);
  const kayitliSet = await s.calistir(() => ayar.gostergeSetleri);
  t.esit(kayitliSet.map((x) => ({ ad: x.ad, vwap: x.secili.includes("vwap"), rvwap: x.secili.includes("rvwap"), rvwapGizli: x.gizli.includes("rvwap"), rsi: x.secili.includes("rsi"), ema: x.secili.includes("ema") })),
    [{ ad: "Trend", vwap: true, rvwap: true, rvwapGizli: true, rsi: true, ema: false }], "Set açık ve gizli göstergeleri kaydeder");

  // Esc önce Set menüsünü kapatır, Göstergeler penceresi açık kalır; ikinci Esc pencereyi kapatır.
  await s.tus("Escape");
  await s.kare(1);
  t.esit(await s.calistir(() => [document.querySelector("#gp-set-menu").hidden, document.querySelector("#gosterge-menu").matches(":popover-open")]),
    [true, true], "İlk Esc yalnız Set menüsünü kapatır");

  // Farklı duruma geç, sonra "Trend" setini uygula: yalnız değişen göstergeler yeniden kurulur ve ayar bir kez yazılır.
  await s.calistir(() => {
    gosterge.acKapat("rsi", false);
    gosterge.acKapat("ema", true);
    window.__kurSay = { vwap: 0, rvwap: 0, rsi: 0, ema: 0 };
    for (const k of Object.keys(window.__kurSay)) {
      const g = gosterge.bul(k);
      if (!g) continue;
      const eskiKur = g.kur;
      g.__eskiKur = eskiKur;
      g.kur = () => { window.__kurSay[k]++; return eskiKur(); };
    }
    window.__setItemSay = 0;
    const eskiYaz = localStorage.setItem.bind(localStorage);
    window.__eskiSetItem = eskiYaz;
    localStorage.setItem = (a, v) => { if (a === "backtest-replay-ayar") window.__setItemSay++; return eskiYaz(a, v); };
  });
  await s.ogeyeTikla("#gp-set-dugme");
  await s.ogeyeTikla('[data-set-uygula="Trend"]');
  await s.kare(2);
  const uygulaSonuc = await s.calistir(() => {
    const r = {
      kur: { ...window.__kurSay },
      yazim: window.__setItemSay,
      durum: [gosterge.acik("vwap"), gosterge.secili("rvwap"), gosterge.gizli("rvwap"), gosterge.acik("rsi"), gosterge.acik("ema")],
    };
    for (const k of Object.keys(window.__kurSay)) {
      const g = gosterge.bul(k);
      if (g?.__eskiKur) { g.kur = g.__eskiKur; delete g.__eskiKur; }
    }
    localStorage.setItem = window.__eskiSetItem;
    delete window.__eskiSetItem;
    return r;
  });
  t.esit(uygulaSonuc.durum, [true, true, true, true, false], "Set uygulandı: açık/gizli durumlar geri geldi");
  t.esit(uygulaSonuc.yazim, 1, "Set uygulanırken ayar yalnız bir kez yazılır");
  t.esit([uygulaSonuc.kur.vwap, uygulaSonuc.kur.rvwap, uygulaSonuc.kur.rsi, uygulaSonuc.kur.ema], [0, 0, 1, 1],
    "Yalnız durumu değişen göstergeler yeniden kurulur (vwap/rvwap değişmedi)");

  // Tanınmayan kimlik atlanır.
  await s.calistir(() => {
    ayar.gostergeSetleri.push({ ad: "Bilinmeyenli", secili: ["vwap", "olmayan-gosterge"], gizli: ["olmayan-gosterge"] });
    ayarKaydet();
    gosterge.setUygula("Bilinmeyenli");
  });
  t.esit(await s.calistir(() => [gosterge.acik("vwap"), gosterge.secili("rsi"), "olmayan-gosterge" in ayar.gosterge]),
    [true, false, false], "Tanınmayan kimlik atlanır, hata vermez");

  // Yenilemede set korunur; silme çalışır.
  await menuKapat();
  await yenile(s);
  await menuAc();
  await s.ogeyeTikla("#gp-set-dugme");
  t.esit(await s.calistir(() => [...document.querySelectorAll(".gp-set-satir")].map((e) => e.dataset.setAd)),
    ["Trend", "Bilinmeyenli"], "Setler yenilemede korunur");
  await s.ogeyeTikla('[data-set-sil="Bilinmeyenli"]');
  await s.ogeyeTikla('[data-set-sil="Trend"]');
  t.esit(await s.calistir(() => [ayar.gostergeSetleri.length, document.querySelectorAll(".gp-set-satir").length]),
    [0, 0], "Set silinir");
  await s.tus("Escape");

  // ─── Yıldızlayınca klavye odağı korunur ────────────────────────────────────
  await s.ogeyeTikla('[data-gp-filtre="hepsi"]');
  await s.calistir(() => document.querySelector('#gp-liste [data-gosterge="vwap"] .gp-yildiz').focus());
  await s.tus("Enter");
  await s.kare(1);
  t.esit(await s.calistir(() => [gosterge.favori("vwap"), document.activeElement?.closest("[data-gosterge]")?.dataset.gosterge, document.activeElement?.classList.contains("gp-yildiz")]),
    [true, "vwap", true], "Yıldızlayınca odak aynı satırın yıldız düğmesinde kalır");
  await s.ogeyeTikla('[data-gp-filtre="favori"]');
  await s.calistir(() => document.querySelector('#gp-liste [data-gosterge="vwap"] .gp-yildiz').focus());
  await s.tus(" ");
  await s.kare(1);
  t.dogru(await s.calistir(() => document.activeElement && document.activeElement !== document.body && document.querySelector("#gosterge-menu").contains(document.activeElement)),
    "Favorilerden çıkarınca odak pencere içinde kalır, düşmez");

  // ─── Lejant modları: Ad ve özet / Yalnız ad / Daraltılmış ─────────────────
  await s.ogeyeTikla('#gp-lejant-sec [data-gl-mod="tam"]');
  await s.kare(2);
  t.dogru(await s.calistir(() => ayar.gostergeLejantModu === "tam" && !!document.querySelector(".gl-ozet")), "Ad ve özet: özet görünür");
  await s.ogeyeTikla('#gp-lejant-sec [data-gl-mod="ad"]');
  await s.kare(2);
  t.esit(await s.calistir(() => [ayar.gostergeLejantModu, !!document.querySelector(".gl-kod"), !!document.querySelector(".gl-ozet")]),
    ["ad", true, false], "Yalnız ad: kod görünür, özet gizli");
  await s.ogeyeTikla('#gp-lejant-sec [data-gl-mod="dar"]');
  await s.kare(2);
  t.esit(await s.calistir(() => [ayar.gostergeLejantModu, !!document.querySelector(".gl-ana.dar"), !!document.querySelector(".gl-satir")]),
    ["dar", true, false], "Daraltılmış: satırlar gizli");
  await menuKapat();

  // Eski gostergeLejantDar okunur.
  await s.calistir(() => { delete ayar.gostergeLejantModu; ayar.gostergeLejantDar = true; ayarKaydet(); });
  await yenile(s);
  t.esit(await s.calistir(() => [gosterge.lejantModu(), !!document.querySelector(".gl-ana.dar")]),
    ["dar", true], "Eski gostergeLejantDar: true daraltılmış olarak açılır");
  await s.ogeyeTikla('[data-gl="daralt"]');
  await s.kare(2);
  t.esit(await s.calistir(() => [gosterge.lejantModu(), !!document.querySelector(".gl-satir")]),
    ["tam", true], "Daraltma düğmesi listeyi geri açar");

  // Lejant düğmeleri fare üstüne gelmeden de klavyeyle erişilebilir.
  const klavyeGoz = await s.calistir(() => {
    const b = document.querySelector('.gl-satir[data-gosterge="vwap"] [data-gl="goz"]');
    const displayOnce = getComputedStyle(b).display;
    b.focus();
    return [displayOnce !== "none", document.activeElement === b, b.getBoundingClientRect().width > 0];
  });
  t.esit(klavyeGoz, [true, true, true], "Lejant düğmeleri klavyeyle odaklanabilir ve odaklanınca görünür");
  await s.tus("Enter");
  await s.kare(2);
  t.esit(await s.calistir(() => gosterge.gizli("vwap")), true, "Klavyeyle Enter göz düğmesini çalıştırır");
  await s.calistir(() => gosterge.gizle("vwap", false));

  // Set uygulandıktan sonra gelecek sızıntısı yok.
  await s.calistir(() => {
    replayBaslat(durum.mumlar.length - 40);
    gosterge.acKapat("rsi", true);
  });
  await s.kare(2);
  const rsiOnce = await s.calistir(() => gosterge.bul("rsi").bolmeSerisi().data().at(-1).value);
  await s.calistir(() => {
    for (let j = durum.i + 1; j < durum.mumlar.length; j++) durum.mumlar[j][4] *= 5;
    gosterge.durumUygula(["vwap", "rsi"], [], { zorlaKur: new Set(["rsi"]) });
  });
  await s.kare(2);
  t.esit(await s.calistir(() => gosterge.bul("rsi").bolmeSerisi().data().at(-1).value), rsiOnce,
    "Gelecekteki mumlar değişse de gösterge sonucu değişmez");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
