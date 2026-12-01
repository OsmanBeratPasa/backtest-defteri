"use strict";

// js/hesap/emir.js: Long/Short emrinin mum mum değerlendirilmesi (bekleyen emrin dolması, stop/hedefte kapanma,
// ilkStop'tan R, seviyeleri sınırlama). Tarayıcısız çalışır.
// Örneklerdeki her sayı elle hesaplanmıştır (yorumlarda hesabı var). Sonda rastgele üretilmiş emir + mum
// dizilerinde değişmezler ve bu dosyadaki bağımsız hesaplarla (bugünkü yeniMumdaKontrol kuralının kopyası;
// long için düz yazılmış, short'u fiyatları eksiye çevirerek bulan ikinci bir yürütücü) karşılaştırma var.

const PAY = 1e-9;

// Mum: [zaman, açılış, yüksek, düşük, kapanış, hacim]. Burada okunur sırayla yazılır: açılış, yüksek, düşük, kapanış.
const mum = (a, y, d, k, zaman = 0) => [zaman, a, y, d, k, 1];

// Tekrarlanabilir rastgele sayı (mulberry32): test her koşuda aynı dizileri üretir.
function rastgele(tohum) {
  let s = tohum >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Bağımsız hesaplar ───────────────────────────────────────────────────────
// Bugünkü kural: pozisyon.js'teki yeniMumdaKontrol'ün hesap kısmının kopyası (piyasa emri, seviyeler sabit).
function bugunku(yon, stop, hedef, mumlar) {
  const k = yon === "long" ? 1 : -1;
  for (let i = 0; i < mumlar.length; i++) {
    const [, acilis, yuksek, dusuk] = mumlar[i];
    const stopaDegdi = k === 1 ? dusuk <= stop : yuksek >= stop;
    const hedefeDegdi = k === 1 ? yuksek >= hedef : dusuk <= hedef;
    if (stopaDegdi) return { i, neden: "stop", cikis: k === 1 ? Math.min(stop, acilis) : Math.max(stop, acilis) };
    if (hedefeDegdi) return { i, neden: "hedef", cikis: hedef };
  }
  return null;
}

// İkinci yürütücü: yalnızca LONG, kurallar düz cümle sırasıyla. Short, bütün fiyatlar eksiye çevrilerek
// (yüksek ↔ düşük yer değiştirir) aynı işleve sokulur: kurallar simetrikse sonuç yalnızca işaret değiştirir.
function longYurut(tur, giris, stop, hedef, mumlar) {
  let acik = tur === "piyasa", dolumI = null, dolum = acik ? giris : null;
  for (let i = 0; i < mumlar.length; i++) {
    const [, a, y, d] = mumlar[i];
    let yeniDoldu = false;
    if (!acik) {
      if (tur === "limit") { if (d > giris) continue; dolum = giris; }
      else { if (y < giris) continue; dolum = a > giris ? a : giris; }
      acik = yeniDoldu = true;
      dolumI = i;
    }
    if (d <= stop) return { dolumI, dolum, i, neden: "stop", cikis: a < stop ? a : stop };
    if (yeniDoldu) {
      if (hedef <= dolum) return { dolumI, dolum, i, neden: "hedef", cikis: dolum };
      continue;
    }
    if (y >= hedef) return { dolumI, dolum, i, neden: "hedef", cikis: hedef };
  }
  return { dolumI, dolum, i: null, neden: null, cikis: null };
}
const eksi = (x) => (x == null ? x : -x);
function ikinciYurutucu(yon, tur, giris, stop, hedef, mumlar) {
  if (yon === "long") return longYurut(tur, giris, stop, hedef, mumlar);
  const s = longYurut(tur, -giris, -stop, -hedef, mumlar.map(([z, a, y, d, k, h]) => [z, -a, -d, -y, -k, h]));
  return { ...s, dolum: eksi(s.dolum), cikis: eksi(s.cikis) };
}

module.exports = async (t) => {
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/hesap/emir.js");
  const emirTuru = b.calistir("emirTuru"), emirOlustur = b.calistir("emirOlustur");
  const emirSinirla = b.calistir("emirSinirla"), emirDegerlendir = b.calistir("emirDegerlendir");
  const emirYurut = b.calistir("emirYurut"), emirElleKapat = b.calistir("emirElleKapat");
  const emirIptal = b.calistir("emirIptal"), emirKaydi = b.calistir("emirKaydi");
  const hesaplaAsil = b.calistir("hesapla");
  // Sayfa maliyetsiz (MALIYET = 0, Osman 2026-12-01); maliyet mekanizması aşağıdaki elle hesaplarda %1 ile sınanır.
  const hesapla = (i) => hesaplaAsil(i, 0.01), MIN_ORAN = b.calistir("EMIR_MIN_ORAN");

  t.esit(b.calistir(() => moduller.has("emir-hesap")), true, "modül kendini kaydeder");
  t.esit(MIN_ORAN, 0.0005, "en az uzaklık %0,05");
  t.esit(b.calistir("MALIYET"), 0, "sayfada maliyet yok (aşağıdaki elle hesaplar %1 ile)");

  // Olayın karşılaştırılacak özeti.
  const olayOzet = (o) => (o == null ? null : o.tip === "dolum" ? ["dolum", o.fiyat, o.tur, o.bosluk]
    : o.tip === "kapanis" ? ["kapanis", o.neden, o.fiyat, o.ayniMumda, o.bosluk] : [o.tip]);
  const adim = (emir, m) => {
    const s = emirDegerlendir(emir, m);
    return { emir: s.emir, olaylar: s.olaylar.map(olayOzet), durum: s.emir.durum };
  };
  const netR = (emir, cikis) => hesapla(emirKaydi(emir, cikis)).net;
  const brutR = (emir, cikis) => hesapla(emirKaydi(emir, cikis)).brut;

  // ─── 1. Emir türü ──────────────────────────────────────────────────────────
  t.esit(emirTuru("long", 100, 100), "piyasa", "tür: giriş = son kapanış → piyasa (long)");
  t.esit(emirTuru("short", 100, 100), "piyasa", "tür: giriş = son kapanış → piyasa (short)");
  t.esit(emirTuru("long", 95, 100), "limit", "tür: long, giriş kapanışın altında → limit");
  t.esit(emirTuru("long", 105, 100), "kirilim", "tür: long, giriş kapanışın üstünde → kırılım");
  t.esit(emirTuru("short", 105, 100), "limit", "tür: short, giriş kapanışın üstünde → limit");
  t.esit(emirTuru("short", 95, 100), "kirilim", "tür: short, giriş kapanışın altında → kırılım");
  t.esit(emirTuru("long", 99.99999, 100), "limit", "tür: çok küçük fark da bekleyen emirdir");

  // ─── 2. Emir oluşturma ─────────────────────────────────────────────────────
  {
    const p = emirOlustur("long", 100, 95, 110, 100);
    t.esit([p.yon, p.durum, p.tur, p.giris, p.stop, p.hedef, p.kilit], ["long", "acik", "piyasa", 100, 95, 110, false], "oluştur: piyasa emri hemen açık, kilitsiz");
    const l = emirOlustur("long", 95, 90, 105, 100);
    t.esit([l.durum, l.tur, l.kilit], ["bekliyor", "limit", false], "oluştur: limit emir bekler");
    const k = emirOlustur("short", 95, 100, 85, 98);
    t.esit([k.durum, k.tur], ["bekliyor", "kirilim"], "oluştur: short kırılım emri bekler");
    const s = emirOlustur("long", 100, 101, 99, 100); // ikisi de yanlış tarafta
    t.yakin(s.stop, 99.95, PAY, "oluştur: yanlış taraftaki stop sınıra çekilir");
    t.yakin(s.hedef, 100.05, PAY, "oluştur: yanlış taraftaki hedef sınıra çekilir");
  }

  // ─── 3. Piyasa emri: bugünkü davranış ──────────────────────────────────────
  // Long: giriş 100, stop 95, hedef 110. 1R = 5. Maliyet = 0,01 × 100 ÷ 5 = 0,2R.
  {
    const L = emirOlustur("long", 100, 95, 110, 100);
    let s = adim(L, mum(100, 104, 96, 102));
    t.esit([s.durum, s.olaylar], ["acik", []], "piyasa long: stopa da hedefe de değmeyen mum → açık kalır");
    t.esit([s.emir.kilit, s.emir.ilkStop, s.emir.dolumFiyati, s.emir.giris], [true, 95, 100, 100], "piyasa long: ilk mumda kilitlenir, ilkStop = o andaki stop");

    s = adim(L, mum(100, 101, 94, 96));
    t.esit(s.olaylar, [["kapanis", "stop", 95, false, false]], "piyasa long: stopa değdi → stoptan");
    t.esit([s.emir.durum, s.emir.cikis, s.emir.neden, s.emir.stopTasindi, s.emir.stopKarda], ["kapali", 95, "stop", false, false], "piyasa long: kapalı emrin alanları");
    t.yakin(brutR(s.emir), -1, PAY, "piyasa long stop: brüt −1R");
    t.yakin(netR(s.emir), -1.2, PAY, "piyasa long stop: net −1,2R");

    s = adim(L, mum(100, 111, 99, 108));
    t.esit(s.olaylar, [["kapanis", "hedef", 110, false, false]], "piyasa long: hedefe değdi → hedeften");
    t.yakin(netR(s.emir), 1.8, PAY, "piyasa long hedef: (110−100)÷5 − 0,2 = 1,8R");
    t.yakin(hesapla(emirKaydi(s.emir)).planRR, 2, PAY, "piyasa long: planlanan R:R 2");

    s = adim(L, mum(100, 112, 94, 100));
    t.esit(s.olaylar, [["kapanis", "stop", 95, false, false]], "piyasa long: aynı mum ikisine de değdi → stop");

    s = adim(L, mum(93, 94, 90, 91));
    t.esit(s.olaylar, [["kapanis", "stop", 93, false, true]], "piyasa long: mum stopun altında açıldı → açılıştan");
    t.yakin(netR(s.emir), -1.6, PAY, "piyasa long boşluk: (93−100)÷5 − 0,2 = −1,6R");

    s = adim(L, mum(93, 111, 90, 100));
    t.esit(s.olaylar, [["kapanis", "stop", 93, false, true]], "piyasa long: boşlukla açılıp hedefe de değen mum → yine açılıştan stop");

    s = adim(L, mum(100, 101, 95, 99));
    t.esit(s.olaylar, [["kapanis", "stop", 95, false, false]], "piyasa long: düşük tam stopta → değdi sayılır");
    s = adim(L, mum(100, 110, 99, 105));
    t.esit(s.olaylar, [["kapanis", "hedef", 110, false, false]], "piyasa long: yüksek tam hedefte → değdi sayılır");
    s = adim(L, mum(100, 109.99, 95.01, 105));
    t.esit(s.olaylar, [], "piyasa long: kıl payı değmeyen mum → açık");

    s = adim(L, mum(112, 115, 111, 114));
    t.esit(s.olaylar, [["kapanis", "hedef", 110, false, false]], "piyasa long: mum hedefin üstünde açıldı → yine hedef fiyatından (iyimser fiyat yok)");
  }
  // Short: giriş 100, stop 105, hedef 90. 1R = 5, maliyet 0,2R.
  {
    const S = emirOlustur("short", 100, 105, 90, 100);
    let s = adim(S, mum(100, 104, 96, 98));
    t.esit([s.durum, s.olaylar, s.emir.ilkStop], ["acik", [], 105], "piyasa short: değmeyen mum → açık, ilkStop 105");
    s = adim(S, mum(100, 106, 99, 104));
    t.esit(s.olaylar, [["kapanis", "stop", 105, false, false]], "piyasa short: stopa değdi → stoptan");
    t.yakin(netR(s.emir), -1.2, PAY, "piyasa short stop: net −1,2R");
    s = adim(S, mum(100, 101, 89, 92));
    t.esit(s.olaylar, [["kapanis", "hedef", 90, false, false]], "piyasa short: hedefe değdi → hedeften");
    t.yakin(netR(s.emir), 1.8, PAY, "piyasa short hedef: net 1,8R");
    s = adim(S, mum(100, 106, 88, 100));
    t.esit(s.olaylar, [["kapanis", "stop", 105, false, false]], "piyasa short: aynı mum ikisine de değdi → stop");
    s = adim(S, mum(107, 110, 106, 108));
    t.esit(s.olaylar, [["kapanis", "stop", 107, false, true]], "piyasa short: mum stopun üstünde açıldı → açılıştan");
    t.yakin(netR(s.emir), -1.6, PAY, "piyasa short boşluk: (100−107)÷5 − 0,2 = −1,6R");
    s = adim(S, mum(100, 105, 99, 101));
    t.esit(s.olaylar, [["kapanis", "stop", 105, false, false]], "piyasa short: yüksek tam stopta → değdi");
    s = adim(S, mum(100, 101, 90, 95));
    t.esit(s.olaylar, [["kapanis", "hedef", 90, false, false]], "piyasa short: düşük tam hedefte → değdi");
    s = adim(S, mum(88, 89, 85, 86));
    t.esit(s.olaylar, [["kapanis", "hedef", 90, false, false]], "piyasa short: mum hedefin altında açıldı → hedef fiyatından");
  }
  // Birkaç mum: ilk iki mum boş, üçüncüde hedef.
  {
    const y = emirYurut(emirOlustur("long", 100, 95, 110, 100), [mum(100, 103, 98, 102, 10), mum(102, 108, 101, 107, 20), mum(107, 111, 106, 110, 30), mum(110, 120, 90, 100, 40)]);
    t.esit([y.emir.durum, y.emir.cikis, y.emir.neden, y.emir.cikisZamani, y.son], ["kapali", 110, "hedef", 30, 2], "yürüt: üçüncü mumda hedef, sonraki mum işlenmez");
    t.esit(y.olaylar.map((o) => [o.tip, o.i, o.zaman]), [["kapanis", 2, 30]], "yürüt: olay mumun dizinini ve zamanını taşır");
  }

  // ─── 4. Limit emir ─────────────────────────────────────────────────────────
  // Long limit: son kapanış 100, giriş 95, stop 90, hedef 105. 1R = 5, maliyet = 0,95 ÷ 5 = 0,19R.
  {
    const L = emirOlustur("long", 95, 90, 105, 100);
    let s = adim(L, mum(100, 101, 95.5, 98));
    t.esit([s.durum, s.olaylar], ["bekliyor", []], "limit long: fiyat girişe inmedi → bekler");
    t.esit([s.emir.ilkStop, s.emir.dolumFiyati], [undefined, undefined], "limit long: dolmayan emirde ilkStop ve dolum fiyatı yok");
    s = adim(L, mum(100, 101, 94, 98, 77));
    t.esit(s.olaylar, [["dolum", 95, "limit", false]], "limit long: düşük girişin altına indi → emir fiyatından dolar");
    t.esit([s.durum, s.emir.kilit, s.emir.giris, s.emir.dolumFiyati, s.emir.emirFiyati, s.emir.ilkStop, s.emir.dolumZamani], ["acik", true, 95, 95, 95, 90, 77], "limit long: dolan emrin alanları (dolum zamanı = mumun zamanı)");
    s = adim(L, mum(100, 101, 95, 98));
    t.esit(s.olaylar, [["dolum", 95, "limit", false]], "limit long: düşük tam girişte → dolar");
    s = adim(L, mum(93, 94, 91, 92));
    t.esit(s.olaylar, [["dolum", 95, "limit", false]], "limit long: mum boşlukla girişin altında açıldı → yine emir fiyatından (iyimser fiyat yok)");
    t.esit([s.emir.giris, s.emir.ilkStop], [95, 90], "limit long boşluk: giriş 95, ilkStop 90");
    s = adim(L, mum(100, 106, 96, 104));
    t.esit([s.durum, s.olaylar], ["bekliyor", []], "limit long: dolmadan hedef seviyesine değmek hiçbir şey yapmaz");
  }
  // Short limit: son kapanış 100, giriş 105, stop 110, hedef 95.
  {
    const S = emirOlustur("short", 105, 110, 95, 100);
    t.esit([S.durum, S.tur], ["bekliyor", "limit"], "limit short: bekler");
    let s = adim(S, mum(100, 104.5, 99, 102));
    t.esit([s.durum, s.olaylar], ["bekliyor", []], "limit short: fiyat girişe çıkmadı → bekler");
    s = adim(S, mum(100, 106, 99, 104));
    t.esit(s.olaylar, [["dolum", 105, "limit", false]], "limit short: yüksek girişi geçti → emir fiyatından dolar");
    s = adim(S, mum(100, 105, 99, 104));
    t.esit(s.olaylar, [["dolum", 105, "limit", false]], "limit short: yüksek tam girişte → dolar");
    s = adim(S, mum(107, 109, 106, 108));
    t.esit(s.olaylar, [["dolum", 105, "limit", false]], "limit short: boşlukla girişin üstünde açıldı → yine emir fiyatından");
    s = adim(S, mum(100, 104, 94, 96));
    t.esit([s.durum, s.olaylar], ["bekliyor", []], "limit short: dolmadan hedef seviyesine değmek hiçbir şey yapmaz");
  }

  // ─── 5. Kırılım emri ───────────────────────────────────────────────────────
  // Long kırılım: son kapanış 102, giriş 105, stop 100, hedef 115.
  {
    const L = emirOlustur("long", 105, 100, 115, 102);
    t.esit([L.durum, L.tur], ["bekliyor", "kirilim"], "kırılım long: bekler");
    let s = adim(L, mum(102, 104.9, 101, 104));
    t.esit([s.durum, s.olaylar], ["bekliyor", []], "kırılım long: fiyat girişe çıkmadı → bekler");
    s = adim(L, mum(102, 104, 98, 99));
    t.esit([s.durum, s.olaylar], ["bekliyor", []], "kırılım long: dolmadan stop seviyesine değmek hiçbir şey yapmaz (işlem yok)");
    s = adim(L, mum(103, 106, 102.5, 105.5));
    t.esit(s.olaylar, [["dolum", 105, "kirilim", false]], "kırılım long: yüksek girişi geçti → emir fiyatından dolar");
    t.esit([s.emir.giris, s.emir.ilkStop], [105, 100], "kırılım long: giriş 105, ilkStop 100 (1R = 5)");
    s = adim(L, mum(103, 105, 102.5, 104));
    t.esit(s.olaylar, [["dolum", 105, "kirilim", false]], "kırılım long: yüksek tam girişte → dolar");
    s = adim(L, mum(105, 106, 104, 105.5));
    t.esit(s.olaylar, [["dolum", 105, "kirilim", false]], "kırılım long: tam girişten açılan mum → emir fiyatından, boşluk değil");

    // Boşluk: mum 107'den açıldı. Dolum 107 (daha kötü); ilkStop yine 100 → 1R = 7 (risk büyür).
    s = adim(L, mum(107, 109, 106, 108, 50));
    t.esit(s.olaylar, [["dolum", 107, "kirilim", true]], "kırılım long: mum girişin üstünde açıldı → açılıştan dolar");
    t.esit([s.emir.giris, s.emir.dolumFiyati, s.emir.emirFiyati, s.emir.ilkStop, s.emir.stop], [107, 107, 105, 100, 100], "kırılım long boşluk: giriş = dolum 107, emir fiyatı 105, ilkStop aynı seviyede (100)");
    t.yakin(hesapla(emirKaydi(s.emir, 107)).risk, 7, PAY, "kırılım long boşluk: 1R = 7 (risk büyüdü)");
    // Sonraki mum hedefe (115) değer: brüt (115−107)÷7, maliyet 1,07÷7 → net 6,93÷7 = 0,99R.
    const y = emirYurut(L, [mum(107, 109, 106, 108, 50), mum(108, 116, 107.5, 115, 60)]);
    t.esit(y.olaylar.map((o) => [...olayOzet(o), o.i]), [["dolum", 107, "kirilim", true, 0], ["kapanis", "hedef", 115, false, false, 1]], "kırılım long boşluk: sonraki mumda hedef");
    t.esit(emirKaydi(y.emir), { yon: "long", giris: 107, stop: 100, hedef: 115, cikis: 115 }, "kırılım long boşluk: defter kaydı dolum fiyatı ve ilkStop ile");
    t.yakin(brutR(y.emir), 8 / 7, PAY, "kırılım long boşluk: brüt 8÷7");
    t.yakin(netR(y.emir), 0.99, PAY, "kırılım long boşluk: net 0,99R");
    t.esit([y.emir.dolumZamani, y.emir.cikisZamani], [50, 60], "kırılım long: dolum ve çıkış zamanları");
  }
  // Short kırılım: son kapanış 98, giriş 95, stop 100, hedef 85.
  {
    const S = emirOlustur("short", 95, 100, 85, 98);
    let s = adim(S, mum(98, 99, 95.1, 96));
    t.esit([s.durum, s.olaylar], ["bekliyor", []], "kırılım short: fiyat girişe inmedi → bekler");
    s = adim(S, mum(98, 101, 96, 100));
    t.esit([s.durum, s.olaylar], ["bekliyor", []], "kırılım short: dolmadan stop seviyesine değmek hiçbir şey yapmaz");
    s = adim(S, mum(97, 97.5, 94, 94.5));
    t.esit(s.olaylar, [["dolum", 95, "kirilim", false]], "kırılım short: düşük girişi geçti → emir fiyatından");
    s = adim(S, mum(97, 97.5, 95, 96));
    t.esit(s.olaylar, [["dolum", 95, "kirilim", false]], "kırılım short: düşük tam girişte → dolar");
    // Boşluk: 93'ten açıldı. Dolum 93, ilkStop 100 → 1R = 7. Sonra hedef 85: brüt 8÷7, maliyet 0,93÷7 → net 7,07÷7 = 1,01R.
    s = adim(S, mum(93, 94, 91, 92));
    t.esit(s.olaylar, [["dolum", 93, "kirilim", true]], "kırılım short: mum girişin altında açıldı → açılıştan dolar");
    t.esit([s.emir.giris, s.emir.emirFiyati, s.emir.ilkStop], [93, 95, 100], "kırılım short boşluk: giriş 93, ilkStop 100");
    const y = emirYurut(S, [mum(93, 94, 91, 92), mum(92, 93, 84, 85)]);
    t.esit(emirKaydi(y.emir), { yon: "short", giris: 93, stop: 100, hedef: 85, cikis: 85 }, "kırılım short boşluk: defter kaydı");
    t.yakin(netR(y.emir), 1.01, PAY, "kırılım short boşluk: net 1,01R");
  }

  // ─── 6. Dolduğu mumda ──────────────────────────────────────────────────────
  {
    // Long limit 95 / stop 90 / hedef 105. Mum hem girişe hem stopa değdi → aynı mumda stop: −1 − 0,19.
    const L = emirOlustur("long", 95, 90, 105, 100);
    let s = adim(L, mum(100, 101, 89, 92));
    t.esit(s.olaylar, [["dolum", 95, "limit", false], ["kapanis", "stop", 90, true, false]], "dolum mumu (limit long): stopa da değdi → aynı mumda stop, iki olay");
    t.esit([s.durum, s.emir.ayniMumda, s.emir.dolumFiyati], ["kapali", true, 95], "dolum mumu: kapalı, ayniMumda");
    t.yakin(netR(s.emir), -1.19, PAY, "dolum mumu (limit long) stop: −1 − 0,95÷5 = −1,19R");
    const tek = emirDegerlendir(L, mum(100, 101, 89, 92));
    t.esit([tek.olay.tip, tek.olaylar.length, tek.olaylar[0].tip], ["kapanis", 2, "dolum"], "dolum mumu: olay sonuncusudur (kapanış), olaylar sırayla");
    s = adim(L, mum(100, 101, 90, 92));
    t.esit(s.olaylar[1], ["kapanis", "stop", 90, true, false], "dolum mumu (limit long): düşük tam stopta → stop");

    // Dolduğu mumda hedefe değmesi sayılmaz; sonraki mumda sayılır.
    s = adim(L, mum(100, 106, 94, 104));
    t.esit([s.durum, s.olaylar], ["acik", [["dolum", 95, "limit", false]]], "dolum mumu (limit long): hedefe değmesi sayılmaz → açık kalır");
    const s2 = adim(s.emir, mum(104, 105, 103, 104.5));
    t.esit(s2.olaylar, [["kapanis", "hedef", 105, false, false]], "dolumdan sonraki mum: hedefe değdi → hedeften");
    t.yakin(netR(s2.emir), 1.81, PAY, "limit long hedef: (105−95)÷5 − 0,19 = 1,81R");
    const s3 = adim(s.emir, mum(104, 104.5, 96, 97));
    t.esit([s3.durum, s3.olaylar], ["acik", []], "dolumdan sonraki mum: hiçbirine değmedi → açık");

    // Boşlukla hem girişin hem stopun altında açılan mum: limit emir kendi fiyatından (95) dolar, açılıştan (85) çıkar.
    // Brüt (85−95)÷5 = −2, net −2,19.
    s = adim(L, mum(85, 88, 84, 86));
    t.esit(s.olaylar, [["dolum", 95, "limit", false], ["kapanis", "stop", 85, true, true]], "limit long: mum girişin de stopun da altında açıldı → emir fiyatından dolar, açılıştan çıkar");
    t.yakin(netR(s.emir), -2.19, PAY, "limit long çifte boşluk: net −2,19R (en kötü senaryo)");
  }
  {
    // Short limit 105 / stop 110 / hedef 95. Maliyet 1,05 ÷ 5 = 0,21.
    const S = emirOlustur("short", 105, 110, 95, 100);
    let s = adim(S, mum(100, 111, 99, 108));
    t.esit(s.olaylar, [["dolum", 105, "limit", false], ["kapanis", "stop", 110, true, false]], "dolum mumu (limit short): stopa da değdi → aynı mumda stop");
    t.yakin(netR(s.emir), -1.21, PAY, "dolum mumu (limit short) stop: −1,21R");
    s = adim(S, mum(100, 106, 94, 96));
    t.esit([s.durum, s.olaylar], ["acik", [["dolum", 105, "limit", false]]], "dolum mumu (limit short): hedefe değmesi sayılmaz");
    const s2 = adim(s.emir, mum(96, 97, 95, 96));
    t.esit(s2.olaylar, [["kapanis", "hedef", 95, false, false]], "dolumdan sonraki mum (short): hedefe değdi");
    t.yakin(netR(s2.emir), 1.79, PAY, "limit short hedef: 2 − 0,21 = 1,79R");
    s = adim(S, mum(115, 116, 112, 113));
    t.esit(s.olaylar, [["dolum", 105, "limit", false], ["kapanis", "stop", 115, true, true]], "limit short: mum stopun da üstünde açıldı → açılıştan çıkar");
    t.yakin(netR(s.emir), -2.21, PAY, "limit short çifte boşluk: net −2,21R");
  }
  {
    // Kırılım long 105 / stop 100 / hedef 115, kapanış 102.
    const L = emirOlustur("long", 105, 100, 115, 102);
    let s = adim(L, mum(102, 106, 99, 100));
    t.esit(s.olaylar, [["dolum", 105, "kirilim", false], ["kapanis", "stop", 100, true, false]], "dolum mumu (kırılım long): stopa da değdi → stop");
    t.yakin(netR(s.emir), -1.21, PAY, "dolum mumu (kırılım long) stop: −1 − 1,05÷5 = −1,21R");
    s = adim(L, mum(102, 116, 101, 115));
    t.esit([s.durum, s.olaylar], ["acik", [["dolum", 105, "kirilim", false]]], "dolum mumu (kırılım long): hedefe değmesi sayılmaz");
    // Boşlukla dolup aynı mumda stopa inen mum: dolum 107, çıkış 100 → brüt −1 (1R = 7), maliyet 1,07÷7.
    s = adim(L, mum(107, 108, 99, 100));
    t.esit(s.olaylar, [["dolum", 107, "kirilim", true], ["kapanis", "stop", 100, true, false]], "kırılım long: boşlukla doldu, aynı mumda stop");
    t.yakin(netR(s.emir), -1 - 1.07 / 7, PAY, "kırılım long boşluk + stop: −1 − 1,07÷7");

    // Boşluk hedefi de geçti (açılış 117 > hedef 115): dolum fiyatından kapanır, brüt 0, net −1,17÷17.
    s = adim(L, mum(117, 119, 116, 118));
    t.esit(s.olaylar, [["dolum", 117, "kirilim", true], ["kapanis", "hedef", 117, true, true]], "kırılım long: boşluk hedefi de geçti → dolum fiyatından kapanır");
    t.yakin(brutR(s.emir), 0, PAY, "kırılım long hedef ötesi boşluk: brüt 0R");
    t.yakin(netR(s.emir), -1.17 / 17, PAY, "kırılım long hedef ötesi boşluk: net −maliyet");
    s = adim(L, mum(115, 119, 114, 118));
    t.esit(s.olaylar, [["dolum", 115, "kirilim", true], ["kapanis", "hedef", 115, true, true]], "kırılım long: tam hedeften açıldı → dolum fiyatından kapanır");
    s = adim(L, mum(117, 119, 99, 100));
    t.esit(s.olaylar, [["dolum", 117, "kirilim", true], ["kapanis", "stop", 100, true, false]], "kırılım long: hedef ötesi boşluk ama stopa da değdi → stop");
  }
  {
    // Kırılım short 95 / stop 100 / hedef 85, kapanış 98.
    const S = emirOlustur("short", 95, 100, 85, 98);
    let s = adim(S, mum(98, 101, 94, 99));
    t.esit(s.olaylar, [["dolum", 95, "kirilim", false], ["kapanis", "stop", 100, true, false]], "dolum mumu (kırılım short): stopa da değdi → stop");
    s = adim(S, mum(98, 99, 84, 86));
    t.esit([s.durum, s.olaylar], ["acik", [["dolum", 95, "kirilim", false]]], "dolum mumu (kırılım short): hedefe değmesi sayılmaz");
    s = adim(S, mum(83, 84, 82, 83));
    t.esit(s.olaylar, [["dolum", 83, "kirilim", true], ["kapanis", "hedef", 83, true, true]], "kırılım short: boşluk hedefi de geçti → dolum fiyatından kapanır");
  }

  // ─── 7. ilkStop'tan R: stop ve hedef taşınınca ─────────────────────────────
  {
    // Long 100 / stop 95 / hedef 120. İlk mum boş, kapanış 103.
    const a = emirDegerlendir(emirOlustur("long", 100, 95, 120, 100), mum(100, 104, 99, 103)).emir;
    t.yakin(netR(a, 103), 0.4, PAY, "açık işlemin anlık R'si: (103−100)÷5 − 0,2 = 0,4R");

    // Stop başa başa (100) çekildi. Sonraki mum 99,5'e indi → stop 100'den: brüt 0, net −0,2.
    const bb = emirSinirla({ ...a, stop: 100 }, 103);
    t.esit([bb.stop, bb.ilkStop, bb.giris, bb.hedef], [100, 95, 100, 120], "başa baş: stop girişe taşınır, ilkStop değişmez");
    let s = emirDegerlendir(bb, mum(103, 104, 99.5, 100.5));
    t.esit(olayOzet(s.olay), ["kapanis", "stop", 100, false, false], "başa baş stop tetiklendi");
    t.esit([s.olay.stopTasindi, s.olay.stopKarda, s.emir.stopTasindi, s.emir.stopKarda], [true, true, true, true], "başa baş: stopTasindi ve stopKarda işaretli");
    t.esit(emirKaydi(s.emir), { yon: "long", giris: 100, stop: 95, hedef: 120, cikis: 100 }, "başa baş: deftere ilkStop yazılır");
    t.yakin(brutR(s.emir), 0, PAY, "başa baş: brüt 0R");
    t.yakin(netR(s.emir), -0.2, PAY, "başa baş: net −0,2R (yalnızca maliyet)");

    // İz süren stop: iki mum sonra kapanış 110, stop 108'e. Sonraki mum 107'ye indi → 108'den: (108−100)÷5 = 1,6; net 1,4.
    const a2 = emirDegerlendir(a, mum(103, 111, 102, 110)).emir;
    const iz = emirSinirla({ ...a2, stop: 108 }, 110);
    t.esit([iz.stop, iz.ilkStop], [108, 95], "iz süren stop: girişin kâr tarafına geçebilir");
    s = emirDegerlendir(iz, mum(110, 111, 107, 109));
    t.esit([...olayOzet(s.olay), s.olay.stopTasindi, s.olay.stopKarda], ["kapanis", "stop", 108, false, false, true, true], "iz süren stop tetiklendi: neden stop, ama kârda");
    t.yakin(brutR(s.emir), 1.6, PAY, "iz süren stop: brüt +1,6R");
    t.yakin(netR(s.emir), 1.4, PAY, "iz süren stop: net +1,4R (pozitif, neden stop)");
    // Aynı stop, mum 106'dan açıldı (boşluk) → açılıştan: (106−100)÷5 − 0,2 = 1,0.
    s = emirDegerlendir(iz, mum(106, 107, 105, 106));
    t.esit(olayOzet(s.olay), ["kapanis", "stop", 106, false, true], "iz süren stop: boşlukta açılıştan");
    t.yakin(netR(s.emir), 1.0, PAY, "iz süren stop boşluk: net +1,0R");
    // İz süren stop ve hedef aynı mumda → stop.
    s = emirDegerlendir(iz, mum(110, 121, 107, 115));
    t.esit(olayOzet(s.olay), ["kapanis", "stop", 108, false, false], "iz süren stop ve hedef aynı mumda → stop");

    // Stop uzağa (90) taşındı ve tetiklendi: R ilkStop'tan → (90−100)÷5 = −2; net −2,2.
    const uzak = emirSinirla({ ...a, stop: 90 }, 103);
    s = emirDegerlendir(uzak, mum(103, 104, 89, 91));
    t.esit([...olayOzet(s.olay), s.olay.stopTasindi, s.olay.stopKarda], ["kapanis", "stop", 90, false, false, true, false], "uzağa taşınan stop: taşındı, kârda değil");
    t.yakin(netR(s.emir), -2.2, PAY, "uzağa taşınan stop: −2,2R (1R ilkStop'tan; R geriye dönük küçülmez)");

    // Stop taşınınca anlık R ve 1R değişmez.
    t.yakin(netR(iz, 110), netR(a2, 110), 0, "stop taşınınca anlık R değişmez");
    t.yakin(hesapla(emirKaydi(iz, 110)).risk, 5, PAY, "stop taşınınca 1R = 5 kalır");

    // Hedef taşındı (120 → 106): çıkış taşınmış hedeften, kayıttaki hedef kapanış anındaki.
    const h = emirSinirla({ ...a, hedef: 106 }, 103);
    s = emirDegerlendir(h, mum(103, 107, 102, 106));
    t.esit(olayOzet(s.olay), ["kapanis", "hedef", 106, false, false], "taşınan hedef: çıkış yeni hedeften");
    t.esit(emirKaydi(s.emir), { yon: "long", giris: 100, stop: 95, hedef: 106, cikis: 106 }, "taşınan hedef: kayıtta kapanış anındaki hedef");
    t.yakin(netR(s.emir), 1.0, PAY, "taşınan hedef: (106−100)÷5 − 0,2 = 1,0R");
    t.esit([s.emir.stopTasindi, s.emir.stopKarda], [false, false], "hedefte kapanan, stopu taşınmamış işlem");
  }
  {
    // Short 100 / stop 105 / hedef 80. Kapanış 92; stop 94'e (kârda). Mum 95'e çıktı → 94'ten: (100−94)÷5 = 1,2; net 1,0.
    const a = emirDegerlendir(emirOlustur("short", 100, 105, 80, 100), mum(100, 101, 91, 92)).emir;
    const iz = emirSinirla({ ...a, stop: 94 }, 92);
    t.esit([iz.stop, iz.ilkStop], [94, 105], "iz süren stop (short)");
    let s = emirDegerlendir(iz, mum(92, 95, 91, 94.5));
    t.esit([...olayOzet(s.olay), s.olay.stopTasindi, s.olay.stopKarda], ["kapanis", "stop", 94, false, false, true, true], "iz süren stop (short) tetiklendi");
    t.yakin(netR(s.emir), 1.0, PAY, "iz süren stop (short): net +1,0R");
    s = emirDegerlendir(iz, mum(96, 97, 95, 96));
    t.esit(olayOzet(s.olay), ["kapanis", "stop", 96, false, true], "iz süren stop (short): boşlukta açılıştan");
    t.yakin(netR(s.emir), 0.6, PAY, "iz süren stop (short) boşluk: (100−96)÷5 − 0,2 = 0,6R");
    const bb = emirSinirla({ ...a, stop: 100 }, 92);
    s = emirDegerlendir(bb, mum(92, 100, 91, 99));
    t.yakin(netR(s.emir), -0.2, PAY, "başa baş (short): net −0,2R");
    t.esit(s.emir.stopKarda, true, "başa baş (short): stopKarda");
  }
  {
    // Bekleyen emirde stop, dolmadan önce taşınırsa ilkStop dolum anındaki stoptur.
    const L = emirSinirla({ ...emirOlustur("long", 95, 90, 105, 100), stop: 93 }, 100);
    const s = emirDegerlendir(L, mum(100, 101, 94, 96));
    t.esit([s.emir.ilkStop, s.emir.stop], [93, 93], "bekleyen emirde taşınan stop: ilkStop = dolum anındaki stop");
    const son = emirDegerlendir(s.emir, mum(96, 97, 92, 93));
    t.esit(son.olay.stopTasindi, false, "dolmadan önce taşınan stop 'taşındı' sayılmaz");
    t.yakin(netR(son.emir), -1 - 0.95 / 2, PAY, "dolmadan önce daraltılan stop: 1R = 2 → −1 − 0,475");
    // Piyasa emrinde de: ilk mumdan önce düzeltilen stop ilkStop olur.
    const P = emirSinirla({ ...emirOlustur("long", 100, 95, 110, 100), stop: 98 }, 100);
    t.esit([P.durum, P.tur, P.kilit, P.stop], ["acik", "piyasa", false, 98], "piyasa emri ilk mumdan önce düzeltilebilir");
    t.esit(emirDegerlendir(P, mum(100, 101, 99, 100)).emir.ilkStop, 98, "piyasa emri: ilkStop = ilk mum açılırkenki stop");
  }

  // ─── 8. Sınırlama ──────────────────────────────────────────────────────────
  {
    // Kilitsiz long, giriş 100: en az uzaklık 100 × 0,0005 = 0,05.
    const L = emirOlustur("long", 100, 95, 110, 100);
    const sin = (e, degisiklik, kapanis) => emirSinirla({ ...e, ...degisiklik }, kapanis);
    t.esit([sin(L, {}, 100).stop, sin(L, {}, 100).hedef], [95, 110], "sınırla: geçerli seviyelere dokunmaz");
    t.yakin(sin(L, { stop: 99.99 }, 100).stop, 99.95, PAY, "sınırla: girişe çok yakın stop %0,05'e çekilir");
    t.yakin(sin(L, { stop: 100 }, 100).stop, 99.95, PAY, "sınırla: girişteki stop çekilir");
    t.yakin(sin(L, { stop: 104 }, 100).stop, 99.95, PAY, "sınırla: yanlış taraftaki stop çekilir");
    t.esit(sin(L, { stop: 99.9 }, 100).stop, 99.9, "sınırla: yeterince uzak stop kalır");
    t.esit(sin(L, { stop: 1 }, 100).stop, 1, "sınırla: çok uzak stop kalır");
    t.yakin(sin(L, { hedef: 100.01 }, 100).hedef, 100.05, PAY, "sınırla: girişe çok yakın hedef çekilir");
    t.yakin(sin(L, { hedef: 97 }, 100).hedef, 100.05, PAY, "sınırla: yanlış taraftaki hedef çekilir");
    t.esit(sin(L, { hedef: 100.1 }, 100).hedef, 100.1, "sınırla: yeterince uzak hedef kalır");
    t.yakin(sin(L, { stop: NaN }, 100).stop, 99.95, PAY, "sınırla: sayı olmayan stop sınıra");
    t.yakin(sin(L, { hedef: undefined }, 100).hedef, 100.05, PAY, "sınırla: tanımsız hedef sınıra");
    const bir = sin(L, { stop: 100.5, hedef: 99 }, 100);
    t.esit(emirSinirla(bir, 100), bir, "sınırla: iki kez uygulamak sonucu değiştirmez");

    // Kilitsiz short, giriş 200: en az uzaklık 0,1.
    const S = emirOlustur("short", 200, 210, 180, 200);
    t.yakin(sin(S, { stop: 200.01 }, 200).stop, 200.1, PAY, "sınırla (short): yakın stop çekilir");
    t.yakin(sin(S, { stop: 190 }, 200).stop, 200.1, PAY, "sınırla (short): yanlış taraftaki stop çekilir");
    t.yakin(sin(S, { hedef: 199.99 }, 200).hedef, 199.9, PAY, "sınırla (short): yakın hedef çekilir");
    t.yakin(sin(S, { hedef: 205 }, 200).hedef, 199.9, PAY, "sınırla (short): yanlış taraftaki hedef çekilir");
    t.esit([sin(S, { stop: 203, hedef: 150 }, 200).stop, sin(S, { stop: 203, hedef: 150 }, 200).hedef], [203, 150], "sınırla (short): geçerli seviyeler kalır");

    // Giriş taşınınca tür ve durum yeniden belirlenir; stop/hedef yeni girişe göre sınırlanır.
    let g = sin(L, { giris: 97 }, 100);
    t.esit([g.durum, g.tur, g.kilit, g.stop], ["bekliyor", "limit", false, 95], "sınırla: giriş aşağı taşındı → limit, bekler");
    g = sin(L, { giris: 104 }, 100);
    t.esit([g.durum, g.tur], ["bekliyor", "kirilim"], "sınırla: giriş yukarı taşındı → kırılım, bekler");
    g = sin(L, { giris: 94 }, 100); // stop 95 artık girişin üstünde: 94 − 0,047 = 93,953
    t.yakin(g.stop, 93.953, PAY, "sınırla: giriş stopun altına taşındı → stop yeni girişin altına çekilir");
    g = sin(L, { giris: 112 }, 100); // hedef 110 artık girişin altında: 112 + 0,056
    t.yakin(g.hedef, 112.056, PAY, "sınırla: giriş hedefin üstüne taşındı → hedef yeni girişin üstüne çekilir");
    g = sin(sin(L, { giris: 97 }, 100), { giris: 100 }, 100);
    t.esit([g.durum, g.tur, g.kilit], ["acik", "piyasa", false], "sınırla: giriş son kapanışa geri çekildi → yine piyasa emri");
    g = sin(emirOlustur("short", 105, 110, 95, 100), { giris: 98 }, 100);
    t.esit([g.durum, g.tur], ["bekliyor", "kirilim"], "sınırla (short): limit emir aşağı taşındı → kırılım");

    // Kilitli açık long: giriş 100, ilkStop 95; son kapanış 110 → pay 110 × 0,0005 = 0,055.
    const A = emirYurut(emirOlustur("long", 100, 95, 150, 100), [mum(100, 104, 99, 103), mum(103, 111, 102, 110)]).emir;
    t.esit([A.durum, A.kilit], ["acik", true], "sınırla: açık ve kilitli işlem hazır");
    t.esit(sin(A, { stop: 105 }, 110).stop, 105, "sınırla (açık): stop girişin kâr tarafına geçebilir");
    t.esit(sin(A, { stop: 100 }, 110).stop, 100, "sınırla (açık): başa baş stop");
    t.esit(sin(A, { stop: 80 }, 110).stop, 80, "sınırla (açık): stop uzağa taşınabilir");
    t.yakin(sin(A, { stop: 110 }, 110).stop, 109.945, PAY, "sınırla (açık): son kapanıştaki stop altına çekilir");
    t.yakin(sin(A, { stop: 109.99 }, 110).stop, 109.945, PAY, "sınırla (açık): son kapanışa çok yakın stop çekilir");
    t.yakin(sin(A, { stop: 115 }, 110).stop, 109.945, PAY, "sınırla (açık): son kapanışın üstündeki stop çekilir (yoksa anında tetiklenirdi)");
    t.esit(sin(A, { stop: 109.9 }, 110).stop, 109.9, "sınırla (açık): son kapanışın yeterince altındaki stop kalır");
    t.yakin(sin(A, { hedef: 110 }, 110).hedef, 110.055, PAY, "sınırla (açık): son kapanıştaki hedef üstüne çekilir");
    t.yakin(sin(A, { hedef: 105 }, 110).hedef, 110.055, PAY, "sınırla (açık): son kapanışın altındaki hedef çekilir");
    t.esit(sin(A, { hedef: 110.2 }, 110).hedef, 110.2, "sınırla (açık): son kapanışın üstündeki hedef kalır");
    t.yakin(sin(A, { stop: NaN }, 110).stop, 109.945, PAY, "sınırla (açık): sayı olmayan stop sınıra");
    const d = sin(A, { stop: 108, hedef: 130 }, 110);
    t.esit([d.giris, d.ilkStop, d.durum, d.tur, d.kilit, d.dolumFiyati], [100, 95, "acik", "piyasa", true, 100], "sınırla (açık): giriş, ilkStop, tür, durum değişmez");
    // Fiyat girişin altındayken (kapanış 97): hedef girişin altına bile çekilebilir, stop 97'nin altında kalır.
    t.esit(sin(A, { hedef: 98 }, 97).hedef, 98, "sınırla (açık): hedef girişin kayıp tarafına inebilir (zararı küçültmek için)");
    t.yakin(sin(A, { stop: 99 }, 97).stop, 97 - 97 * 0.0005, PAY, "sınırla (açık): fiyat girişin altındayken stop başa başa çekilemez");

    // Kilitli açık short: giriş 100, ilkStop 105; son kapanış 90 → pay 0,045.
    const B = emirYurut(emirOlustur("short", 100, 105, 70, 100), [mum(100, 101, 89, 90)]).emir;
    t.esit(sin(B, { stop: 95 }, 90).stop, 95, "sınırla (açık short): stop girişin kâr tarafına geçebilir");
    t.yakin(sin(B, { stop: 89 }, 90).stop, 90.045, PAY, "sınırla (açık short): son kapanışın altındaki stop üstüne çekilir");
    t.yakin(sin(B, { stop: 90 }, 90).stop, 90.045, PAY, "sınırla (açık short): son kapanıştaki stop çekilir");
    t.yakin(sin(B, { hedef: 91 }, 90).hedef, 89.955, PAY, "sınırla (açık short): son kapanışın üstündeki hedef altına çekilir");
    t.esit(sin(B, { hedef: 85 }, 90).hedef, 85, "sınırla (açık short): geçerli hedef kalır");

    // Sınırlanmış stop bir sonraki mumda "anında" tetiklenmez: mum son kapanıştan açılıp yukarı giderse açık kalır.
    const yakin = sin(A, { stop: 200 }, 110);
    t.esit(emirDegerlendir(yakin, mum(110, 112, 110, 111)).emir.durum, "acik", "sınırlanan stop, son kapanıştan açılan mumda kendiliğinden tetiklenmez");

    // Kapalı ve iptal emir: aynen.
    const K = emirDegerlendir(A, mum(110, 111, 90, 92)).emir;
    t.esit(emirSinirla({ ...K, stop: 500, hedef: 1 }, 92), { ...K, stop: 500, hedef: 1 }, "sınırla: kapalı emre dokunmaz");
    const I = emirIptal(emirOlustur("long", 95, 90, 105, 100));
    t.esit(emirSinirla(I, 100), I, "sınırla: iptal emre dokunmaz");
    const once = JSON.stringify(A);
    emirSinirla(A, 110);
    t.esit(JSON.stringify(A), once, "sınırla: girdiyi değiştirmez");
    t.dogru(emirSinirla(A, 110) !== A, "sınırla: kopya döndürür");
  }

  // ─── 9. Elle kapatma, iptal, kayıt ─────────────────────────────────────────
  {
    const A = emirDegerlendir(emirOlustur("long", 100, 95, 110, 100), mum(100, 104, 99, 103)).emir;
    let s = emirElleKapat(A, 103, 900);
    t.esit([s.emir.durum, s.emir.cikis, s.emir.neden, s.emir.cikisZamani], ["kapali", 103, "elle", 900], "elle kapat: açık işlem verilen fiyattan kapanır");
    t.esit([s.olay.tip, s.olay.neden, s.olay.fiyat, s.olay.ayniMumda, s.olaylar.length], ["kapanis", "elle", 103, false, 1], "elle kapat: olay");
    t.yakin(netR(s.emir), 0.4, PAY, "elle kapat: (103−100)÷5 − 0,2 = 0,4R");
    t.esit(A.durum, "acik", "elle kapat: girdiyi değiştirmez");
    t.esit(olayOzet(emirDegerlendir(s.emir, mum(103, 200, 1, 50)).olay), null, "elle kapanan emir sonraki mumda değişmez");

    // İlk mumunu görmeden kapatılan piyasa emri: ilkStop o andaki stop; net = −maliyet.
    s = emirElleKapat(emirOlustur("short", 100, 104, 90, 100), 100);
    t.esit([s.emir.durum, s.emir.ilkStop, s.emir.dolumFiyati, s.emir.kilit], ["kapali", 104, 100, true], "elle kapat: ilk mumdan önce de kapatılabilir");
    t.yakin(netR(s.emir), -0.25, PAY, "elle kapat (hemen): 0 − 1÷4 = −0,25R");

    // Taşınmış stopla elle kapatma: R ilkStop'tan.
    s = emirElleKapat(emirSinirla({ ...A, stop: 101 }, 103), 102);
    t.esit(emirKaydi(s.emir), { yon: "long", giris: 100, stop: 95, hedef: 110, cikis: 102 }, "elle kapat: kayıtta ilkStop");
    t.yakin(netR(s.emir), 0.2, PAY, "elle kapat (taşınmış stop): 2÷5 − 0,2 = 0,2R");

    // Bekleyen emir: "kapat" iptaldir, işlem yok.
    const B = emirOlustur("long", 95, 90, 105, 100);
    s = emirElleKapat(B, 100, 5);
    t.esit([s.emir.durum, s.olay.tip, s.emir.cikis], ["iptal", "iptal", undefined], "elle kapat: bekleyen emir iptal olur, çıkış yok");
    t.esit(emirKaydi(s.emir), null, "iptal emrin defter kaydı yok");
    t.esit(emirKaydi(B), null, "bekleyen emrin defter kaydı yok");
    t.esit(emirIptal(B).durum, "iptal", "iptal: bekleyen emir");
    t.esit(B.durum, "bekliyor", "iptal: girdiyi değiştirmez");
    t.esit(emirIptal(A).durum, "acik", "iptal: açık işlemi iptal etmez");
    const y = emirYurut(emirIptal(B), [mum(100, 101, 80, 90), mum(90, 120, 85, 110)]);
    t.esit([y.emir.durum, y.olaylar.length], ["iptal", 0], "iptal emir mumlarla dolmaz");

    // Kapalı emirde elle kapatma hiçbir şey yapmaz.
    const K = emirDegerlendir(A, mum(103, 104, 94, 95)).emir;
    s = emirElleKapat(K, 200);
    t.esit([s.emir, s.olay, s.olaylar], [K, null, []], "elle kapat: kapalı emir değişmez");

    // Kayıt: açık işlemde çıkış verilerek anlık R.
    t.esit(emirKaydi(A, 101), { yon: "long", giris: 100, stop: 95, hedef: 110, cikis: 101 }, "kayıt: açık işlemde verilen çıkışla");
    t.esit(emirKaydi(A), { yon: "long", giris: 100, stop: 95, hedef: 110, cikis: null }, "kayıt: açık işlemde çıkış yoksa null");
    t.esit(emirKaydi(K), { yon: "long", giris: 100, stop: 95, hedef: 110, cikis: 95 }, "kayıt: kapalı işlemde emrin çıkışı");
  }

  // ─── 10. Çeşitli ───────────────────────────────────────────────────────────
  {
    // Tür yazılmamış bekleyen emir: mumun açılışına göre bulunur.
    const ham = { yon: "long", durum: "bekliyor", giris: 95, stop: 90, hedef: 105 };
    t.esit(adim(ham, mum(100, 101, 94, 96)).olaylar, [["dolum", 95, "limit", false]], "türsüz emir: açılış girişin üstünde → limit gibi dolar");
    t.esit(adim(ham, mum(93, 96, 92, 95.5)).olaylar, [["dolum", 95, "kirilim", false]], "türsüz emir: açılış girişin altında → kırılım gibi (fiyat girişe çıkınca)");
    t.esit(adim(ham, mum(93, 94, 92, 93)).olaylar, [], "türsüz emir: açılış girişin altında, fiyat girişe çıkmadı → bekler");
    t.esit(adim(ham, mum(95, 96, 94.5, 95.5)).olaylar, [["dolum", 95, "limit", false]], "türsüz emir: tam girişten açılan mum → emir fiyatından");
    t.esit(adim(ham, mum(100, 101, 96, 97)).olaylar, [], "türsüz emir: değmedi → bekler");

    // Zincir: limit bekler → dolar → iki mum sonra stop. Dolum tarihi dolum mumunun zamanı.
    const y = emirYurut(emirOlustur("short", 105, 110, 95, 100), [
      mum(100, 103, 99, 102, 10), mum(102, 104, 101, 103, 20), mum(103, 106, 102, 105.5, 30),
      mum(105.5, 107, 104, 106, 40), mum(106, 111, 105, 110, 50), mum(110, 111, 80, 85, 60),
    ]);
    t.esit(y.olaylar.map((o) => [o.tip, o.i, o.fiyat]), [["dolum", 2, 105], ["kapanis", 4, 110]], "zincir: 3. mumda dolum, 5. mumda stop");
    t.esit([y.emir.dolumZamani, y.emir.cikisZamani, y.son, y.emir.ayniMumda], [30, 50, 4, false], "zincir: zamanlar, son işlenen dizin");
    t.yakin(netR(y.emir), -1.21, PAY, "zincir: −1 − 1,05÷5 = −1,21R");
    // Aralık vererek yürütme.
    const y2 = emirYurut(emirOlustur("short", 105, 110, 95, 100), [mum(100, 106, 99, 102), mum(102, 104, 101, 103), mum(103, 106, 102, 105.5)], 1, 1);
    t.esit([y2.emir.durum, y2.son, y2.olaylar.length], ["bekliyor", 1, 0], "yürüt: yalnızca verilen aralık işlenir");
  }

  // ─── 11. Rastgele: bugünkü kuralla aynı (piyasa emri) ──────────────────────
  // Fiyatlar 0,5'lik ızgarada: tam sınırda eşitlik sık sık oluşur.
  const r = rastgele(20261004);
  const izgara = (x) => Math.round(x * 2) / 2;
  function mumDizisi(n, baslangic) {
    const dizi = [];
    let onceki = baslangic;
    for (let i = 0; i < n; i++) {
      const a = r() < 0.7 ? onceki : izgara(onceki + (r() - 0.5) * 12); // %30 boşluklu açılış
      const k = izgara(a + (r() - 0.5) * 8);
      const y = izgara(Math.max(a, k) + r() * 3), d = izgara(Math.min(a, k) - r() * 3);
      dizi.push([1000 + i * 60, a, y, d, k, 1]);
      onceki = k;
    }
    return dizi;
  }
  function rastgeleEmir(kapanis, piyasa) {
    const yon = r() < 0.5 ? "long" : "short", k = yon === "long" ? 1 : -1;
    const giris = piyasa ? kapanis : izgara(kapanis + (r() - 0.5) * 16);
    const stop = giris - k * (0.5 + izgara(r() * 8)), hedef = giris + k * (0.5 + izgara(r() * 12));
    return emirOlustur(yon, giris, stop, hedef, kapanis);
  }

  {
    const hatalar = [];
    let kapanan = 0;
    for (let n = 0; n < 400; n++) {
      const e = rastgeleEmir(100, true), mumlar = mumDizisi(25, 100);
      const beklenen = bugunku(e.yon, e.stop, e.hedef, mumlar), y = emirYurut(e, mumlar);
      const gelen = y.emir.durum === "kapali" ? { i: y.olaylar[y.olaylar.length - 1].i, neden: y.emir.neden, cikis: y.emir.cikis } : null;
      if (gelen) kapanan++;
      if (JSON.stringify(gelen) !== JSON.stringify(beklenen)) hatalar.push({ n, e, beklenen, gelen });
      else if (gelen && Math.abs(netR(y.emir) - hesapla({ yon: e.yon, giris: e.giris, stop: e.stop, hedef: e.hedef, cikis: beklenen.cikis }).net) > PAY) hatalar.push({ n, r: "R farklı" });
    }
    t.esit(hatalar.slice(0, 2), [], "rastgele 400 piyasa emri: bugünkü yeniMumdaKontrol kuralıyla aynı sonuç ve aynı R");
    t.dogru(kapanan > 300, `rastgele piyasa emirlerinin çoğu kapanıyor (${kapanan}/400)`);
  }

  // ─── 12. Rastgele: değişmezler ve ikinci yürütücüyle karşılaştırma ─────────
  {
    const sorun = { girdi: [], dolmadanKapandi: [], kapaliDegisti: [], cikisAralik: [], dolumFiyat: [], yurut: [], ikinci: [], ilkStop: [], r: [] };
    const say = { emir: 0, dolan: 0, kapanan: 0, ayniMumda: 0, bosluk: 0, limit: 0, kirilim: 0, piyasa: 0, hedef: 0, stop: 0 };
    for (let n = 0; n < 1500; n++) {
      const mumlar = mumDizisi(30, 100), ilk = rastgeleEmir(100, r() < 0.15);
      say.emir++;
      say[ilk.tur]++;
      let e = ilk, dolumVar = ilk.durum === "acik";
      for (let i = 0; i < mumlar.length; i++) {
        const m = mumlar[i], once = JSON.stringify(e), mumOnce = JSON.stringify(m), oncekiDurum = e.durum;
        const s = emirDegerlendir(e, m);
        if (JSON.stringify(e) !== once || JSON.stringify(m) !== mumOnce || s.emir === e) sorun.girdi.push({ n, i });
        const [, a, y, d] = m, k = e.yon === "long" ? 1 : -1;
        const dolum = s.olaylar.find((o) => o.tip === "dolum"), kapanis = s.olaylar.find((o) => o.tip === "kapanis");
        if (oncekiDurum === "kapali" && (JSON.stringify(s.emir) !== once || s.olaylar.length || s.olay !== null)) sorun.kapaliDegisti.push({ n, i });
        if (dolum) {
          dolumVar = true;
          say.dolan++;
          if (dolum.bosluk) say.bosluk++;
          // Limit: hep emir fiyatı. Kırılım: emir fiyatı ya da (ötesinde açıldıysa) açılış; mumun aralığında.
          const uygun = e.tur === "limit" ? dolum.fiyat === e.giris
            : (dolum.fiyat === e.giris || (dolum.fiyat === a && (a - e.giris) * k > 0)) && dolum.fiyat >= d && dolum.fiyat <= y;
          if (!uygun || oncekiDurum !== "bekliyor" || s.olaylar[0] !== dolum) sorun.dolumFiyat.push({ n, i, e, m });
          if (s.emir.ilkStop !== e.stop || s.emir.giris !== dolum.fiyat || s.emir.dolumZamani !== m[0]) sorun.ilkStop.push({ n, i });
        }
        if (kapanis) {
          say.kapanan++;
          say[kapanis.neden]++;
          if (kapanis.ayniMumda) say.ayniMumda++;
          if (!dolumVar || (oncekiDurum === "bekliyor" && !dolum)) sorun.dolmadanKapandi.push({ n, i });
          if (kapanis.ayniMumda !== !!dolum) sorun.dolmadanKapandi.push({ n, i, ayniMumda: true });
          // Stop çıkışı mumun [düşük, yüksek] aralığında (açılış da oradadır). Hedef çıkışı da öyle; tek istisna
          // mumun hedefin ötesinde açılması: iyimser fiyat verilmez, çıkış hedef fiyatında kalır.
          const aralikta = kapanis.fiyat >= d && kapanis.fiyat <= y;
          const hedefOtesi = kapanis.neden === "hedef" && kapanis.fiyat === s.emir.hedef && (a - s.emir.hedef) * k > 0;
          if (!(aralikta || hedefOtesi)) sorun.cikisAralik.push({ n, i, e, m, kapanis });
          const kayit = emirKaydi(s.emir), h = hesapla(kayit);
          if (kayit.stop !== s.emir.ilkStop || kayit.giris !== s.emir.dolumFiyati || kayit.cikis !== kapanis.fiyat || !isFinite(h.net)) sorun.r.push({ n, i });
          // Boşluksuz stop: brüt tam −1R. Hedef: brüt = planlanan R:R.
          if (kapanis.neden === "stop" && !kapanis.bosluk && Math.abs(h.brut + 1) > PAY) sorun.r.push({ n, i, brut: h.brut });
          if (kapanis.neden === "stop" && kapanis.bosluk && !(h.brut < -1)) sorun.r.push({ n, i, brut: h.brut });
          if (kapanis.neden === "hedef" && !kapanis.ayniMumda && Math.abs(h.brut - h.planRR) > PAY) sorun.r.push({ n, i, brut: h.brut });
        }
        if (s.olay !== (s.olaylar.length ? s.olaylar[s.olaylar.length - 1] : null)) sorun.yurut.push({ n, i, olay: true });
        e = s.emir;
      }
      // emirYurut, adım adım yürütmeyle aynı son hâli verir.
      const y = emirYurut(ilk, mumlar);
      if (JSON.stringify(y.emir) !== JSON.stringify(e)) sorun.yurut.push({ n });
      // İkinci yürütücü (long düz, short eksiye çevrilerek).
      const iki = ikinciYurutucu(ilk.yon, ilk.tur, ilk.giris, ilk.stop, ilk.hedef, mumlar);
      const dolumOlayi = y.olaylar.find((o) => o.tip === "dolum"), kapanisOlayi = y.olaylar.find((o) => o.tip === "kapanis");
      const gelen = {
        dolumI: dolumOlayi ? dolumOlayi.i : null, dolum: e.durum === "bekliyor" ? null : e.dolumFiyati ?? e.giris,
        i: kapanisOlayi ? kapanisOlayi.i : null, neden: e.neden ?? null, cikis: e.cikis ?? null,
      };
      if (JSON.stringify(gelen) !== JSON.stringify(iki)) sorun.ikinci.push({ n, ilk, gelen, iki });
    }
    t.esit(sorun.girdi.slice(0, 2), [], "değişmez: girdi nesnesi ve mum değişmez, dönen emir yeni nesnedir");
    t.esit(sorun.dolmadanKapandi.slice(0, 2), [], "değişmez: işlem dolmadan kapanmaz; ayniMumda yalnızca dolum mumunda");
    t.esit(sorun.kapaliDegisti.slice(0, 2), [], "değişmez: kapalı emir bir daha değişmez, olay üretmez");
    t.esit(sorun.cikisAralik.slice(0, 2), [], "değişmez: çıkış fiyatı mumun aralığında (ya da ötesinde açılan mumda hedef fiyatında)");
    t.esit(sorun.dolumFiyat.slice(0, 2), [], "değişmez: limit emir fiyatından, kırılım emir fiyatından ya da açılıştan dolar");
    t.esit(sorun.ilkStop.slice(0, 2), [], "değişmez: dolumda ilkStop = o andaki stop, giriş = dolum fiyatı, dolum zamanı = mum");
    t.esit(sorun.r.slice(0, 2), [], "değişmez: kayıt ilkStop ve dolum fiyatıyla; boşluksuz stop −1R, boşluklu < −1R, hedef = plan R:R");
    t.esit(sorun.yurut.slice(0, 2), [], "değişmez: emirYurut adım adım yürütmeyle aynı; olay = son olay");
    t.esit(sorun.ikinci.slice(0, 2), [], "rastgele 1500 emir: bağımsız ikinci yürütücüyle aynı dolum ve kapanış (short = eksiye çevrilmiş long)");
    t.dogru(say.limit > 300 && say.kirilim > 300 && say.piyasa > 100, `rastgele emirler üç türü de kapsıyor (limit ${say.limit}, kırılım ${say.kirilim}, piyasa ${say.piyasa})`);
    t.dogru(say.dolan > 500 && say.ayniMumda > 50 && say.bosluk > 30 && say.hedef > 200 && say.stop > 200,
      `rastgele örnekler kenar durumları kapsıyor (dolan ${say.dolan}, aynı mumda kapanan ${say.ayniMumda}, boşlukla dolan ${say.bosluk}, hedef ${say.hedef}, stop ${say.stop})`);
    t.bilgi(`rastgele: ${say.emir} emir, ${say.dolan} dolum, ${say.kapanan} kapanış (${say.ayniMumda} aynı mumda), ${say.bosluk} boşluklu dolum`);
  }

  // ─── 13. Rastgele: işlem açıkken stop ve hedef taşınıyor ───────────────────
  {
    const sorun = { sinir: [], ilkStop: [], cikis: [], r: [], girdi: [] };
    let tasinan = 0, kardaStop = 0;
    for (let n = 0; n < 1500; n++) {
      const mumlar = mumDizisi(30, 100);
      let e = rastgeleEmir(100, r() < 0.3), ilkStop = null, giris = null;
      for (let i = 0; i < mumlar.length && e.durum !== "kapali"; i++) {
        const m = mumlar[i], k = e.yon === "long" ? 1 : -1;
        const s = emirDegerlendir(e, m);
        if (s.emir.durum !== "bekliyor" && ilkStop == null) { ilkStop = s.emir.ilkStop; giris = s.emir.giris; }
        if (ilkStop != null && (s.emir.ilkStop !== ilkStop || s.emir.giris !== giris)) sorun.ilkStop.push({ n, i });
        const kapanis = s.olaylar.find((o) => o.tip === "kapanis");
        if (kapanis) {
          const [, a, y, d] = m;
          const hedefOtesi = kapanis.neden === "hedef" && (a - s.emir.hedef) * k > 0;
          if (!((kapanis.fiyat >= d && kapanis.fiyat <= y) || hedefOtesi)) sorun.cikis.push({ n, i });
          // R her zaman dolum fiyatı ve ilkStop ile: elle hesap.
          const brut = (k * (kapanis.fiyat - giris)) / Math.abs(giris - ilkStop), maliyet = (0.01 * giris) / Math.abs(giris - ilkStop);
          if (Math.abs(netR(s.emir) - (brut - maliyet)) > PAY) sorun.r.push({ n, i });
          if (kapanis.stopTasindi !== (s.emir.stop !== ilkStop) || kapanis.stopKarda !== ((s.emir.stop - giris) * k >= 0)) sorun.r.push({ n, i, isaret: true });
          if (kapanis.neden === "stop" && kapanis.stopKarda && !kapanis.bosluk) { kardaStop++; if (!(brut >= 0)) sorun.r.push({ n, i, karda: true }); }
        }
        e = s.emir;
        // Açık işlemde rastgele bir stop/hedef isteği → sınırla. Sonuç son kapanışın doğru tarafında olmalı.
        if (e.durum === "acik" && r() < 0.5) {
          const kapanisF = m[4], pay = kapanisF * 0.0005, once = JSON.stringify(e);
          const istek = { ...e, stop: izgara(kapanisF + (r() - 0.6) * 10 * k), hedef: izgara(kapanisF + (r() - 0.2) * 14 * k) };
          const yeni = emirSinirla(istek, kapanisF);
          tasinan++;
          if (JSON.stringify(e) !== once) sorun.girdi.push({ n, i });
          const stopGecerli = (kapanisF - yeni.stop) * k >= pay - 1e-9, hedefGecerli = (yeni.hedef - kapanisF) * k >= pay - 1e-9;
          const gereksiz = ((kapanisF - istek.stop) * k >= pay && yeni.stop !== istek.stop) || ((istek.hedef - kapanisF) * k >= pay && yeni.hedef !== istek.hedef);
          if (!stopGecerli || !hedefGecerli || gereksiz || yeni.ilkStop !== ilkStop || yeni.giris !== giris || yeni.durum !== "acik") sorun.sinir.push({ n, i, istek, yeni });
          e = yeni;
        }
      }
    }
    t.esit(sorun.sinir.slice(0, 2), [], "taşıma: sınırlanan stop son kapanışın kayıp, hedef kâr tarafında; geçerli isteğe dokunulmaz");
    t.esit(sorun.ilkStop.slice(0, 2), [], "taşıma: ilkStop ve giriş, işlem açıldıktan sonra hiç değişmez");
    t.esit(sorun.cikis.slice(0, 2), [], "taşıma: çıkış fiyatı yine mumun aralığında");
    t.esit(sorun.r.slice(0, 2), [], "taşıma: R hep dolum fiyatı ve ilkStop ile; stopTasindi/stopKarda doğru; kârdaki stop ≥ 0R brüt");
    t.esit(sorun.girdi.slice(0, 2), [], "taşıma: sınırla girdiyi değiştirmez");
    t.dogru(tasinan > 500 && kardaStop > 20, `taşıma örnekleri yeterli (${tasinan} taşıma, ${kardaStop} kârda stop)`);
  }
};
