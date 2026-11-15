"use strict";

// js/gunluk/hesap.js: trade günlüğünün saf hesapları (R, maliyet, kâr/zarar, risk bağlama, istatistik, seri,
// beklenti, hata/duygu dökümü, takvim, birleştirme, yedek doğrulama, CSV, bozuk veri). Tarayıcısız çalışır.
// Örneklerdeki her sayı elle hesaplanmıştır (yorumlarda hesabı var).

const PAY = 1e-9;

module.exports = async (t) => {
  const b = t.betik("js/gunluk/hesap.js");
  const c = (f, ...a) => b.calistir(f, ...a);

  // ─── Tek işlem ─────────────────────────────────────────────────────────────
  // Long: giriş 100, stop 95 (1R = 5), hedef 115, çıkış 110, miktar 10, maliyet 2, bakiye 1000.
  // planRR = 15/5 = 3 · brüt = 10/5 = 2 · risk tutarı = 10 × 5 = 50 · %5 · maliyetR = 2/50 = 0,04 · net = 1,96
  // kâr = 10 × 10 − 2 = 98 · süre 10.11 09:00 → 11.11 12:30 = 27,5 sa = 1650 dk
  const long = c(() => gnIslemHesapla({ yon: "long", giris: 100, stop: 95, hedef: 115, cikis: 110, miktar: 10, maliyet: 2, bakiye: 1000,
    girisZamani: "2026-11-10T09:00", cikisZamani: "2026-11-11T12:30" }));
  t.yakin(long.risk1, 5, PAY, "long 1R");
  t.yakin(long.planRR, 3, PAY, "long planlanan R:R");
  t.yakin(long.brutR, 2, PAY, "long brüt R");
  t.yakin(long.riskTutar, 50, PAY, "long risk tutarı");
  t.yakin(long.riskYuzde, 5, PAY, "long risk yüzdesi");
  t.yakin(long.maliyetR, 0.04, PAY, "long maliyet R");
  t.yakin(long.netR, 1.96, PAY, "long net R = brüt − maliyet");
  t.yakin(long.pnl, 98, PAY, "long kâr/zarar tutarı (maliyet düşülmüş)");
  t.esit(long.sure, 1650, "long süre (dakika)");
  t.esit([long.acik, long.kazanc, long.maliyetCevrilemedi], [false, true, false], "long kapalı, kazanç");

  // Short: giriş 200, stop 210 (1R = 10), hedef 170, çıkış 215 (stopun ötesinde), miktar 2.
  // planRR = (200 − 170)/10 = 3 · brüt = −(215 − 200)/10 = −1,5 · kâr = −15 × 2 = −30
  const short = c(() => gnIslemHesapla({ yon: "short", giris: 200, stop: 210, hedef: 170, cikis: 215, miktar: 2,
    girisZamani: "2026-11-10T09:00", cikisZamani: "2026-11-10T09:45" }));
  t.yakin(short.planRR, 3, PAY, "short planlanan R:R (işaret ters)");
  t.yakin(short.brutR, -1.5, PAY, "short brüt R (stopun ötesinde çıkış: 1R'den büyük zarar)");
  t.yakin(short.netR, -1.5, PAY, "short net R (maliyet yok)");
  t.yakin(short.pnl, -30, PAY, "short kâr/zarar");
  t.esit(short.sure, 45, "short süre");
  t.esit(short.kazanc, false, "short kayıp");
  // Short kârda: giriş 200, stop 210, çıkış 185 → +1,5R
  t.yakin(c(() => gnIslemHesapla({ yon: "short", giris: 200, stop: 210, cikis: 185, girisZamani: "2026-11-10T09:00" }).brutR), 1.5, PAY, "short kârda +1,5R");

  // Açık işlem: çıkış yok.
  const acik = c(() => gnIslemHesapla({ yon: "long", giris: 100, stop: 95, hedef: 110, miktar: 1, girisZamani: "2026-11-10T09:00" }));
  t.esit([acik.acik, acik.brutR, acik.netR, acik.pnl, acik.sure, acik.kazanc], [true, null, null, null, null, null], "açık işlemde sonuç alanları boş");
  t.yakin(acik.planRR, 2, PAY, "açık işlemde de planlanan R:R hesaplanır");
  t.yakin(acik.riskTutar, 5, PAY, "açık işlemde risk tutarı");

  // Maliyet var, miktar yok: R'ye çevrilemez; net = brüt, işaretli.
  const cevrilemez = c(() => gnIslemHesapla({ yon: "long", giris: 100, stop: 90, cikis: 120, maliyet: 3, girisZamani: "2026-11-10T09:00" }));
  t.esit([cevrilemez.maliyetR, cevrilemez.maliyetCevrilemedi, cevrilemez.netR, cevrilemez.pnl], [null, true, 2, null], "miktarsız maliyet R'ye çevrilmez");
  // Maliyet sıfır: maliyetR null (maliyet yok sayılır), net = brüt.
  t.esit(c(() => gnIslemHesapla({ yon: "long", giris: 100, stop: 90, cikis: 110, maliyet: 0, miktar: 1, girisZamani: "2026-11-10T09:00" }).netR), 1, "sıfır maliyet");
  // Başa baş + maliyet: net eksi → kayıp.
  const basaBas = c(() => gnIslemHesapla({ yon: "long", giris: 100, stop: 90, cikis: 100, maliyet: 1, miktar: 1, girisZamani: "2026-11-10T09:00" }));
  t.yakin(basaBas.netR, -0.1, PAY, "başa baş çıkışta maliyet net R'yi eksiye çeker (1/10)");
  t.esit(basaBas.kazanc, false, "başa baş + maliyet kazanç değil");

  // ─── Risk bağlama ──────────────────────────────────────────────────────────
  // giriş 100, stop 95 (fark 5), bakiye 1000
  const R = (kaynak, x) => c((k, x) => gnRiskBagla({ giris: 100, stop: 95, bakiye: 1000, miktar: k === "miktar" ? x : 999, riskTutar: k === "tutar" ? x : 999, riskYuzde: k === "yuzde" ? x : 999 }, k), kaynak, x);
  const yz = R("yuzde", 1);   // %1 → 10 → 10/5 = 2 adet
  t.yakin(yz.riskTutar, 10, PAY, "risk %1 → tutar 10"); t.yakin(yz.miktar, 2, PAY, "risk %1 → miktar 2"); t.yakin(yz.riskYuzde, 1, PAY, "kaynak korunur");
  const tt = R("tutar", 25);  // 25 → 5 adet, %2,5
  t.yakin(tt.miktar, 5, PAY, "tutar 25 → miktar 5"); t.yakin(tt.riskYuzde, 2.5, PAY, "tutar 25 → %2,5");
  const mk = R("miktar", 4);  // 4 × 5 = 20, %2
  t.yakin(mk.riskTutar, 20, PAY, "miktar 4 → tutar 20"); t.yakin(mk.riskYuzde, 2, PAY, "miktar 4 → %2");
  t.esit(c(() => gnRiskBagla({ giris: 100, stop: 95, riskTutar: 25 }, "tutar").riskYuzde), null, "bakiye yoksa yüzde hesaplanmaz");
  t.esit(c(() => gnRiskBagla({ giris: 100, stop: 95, riskYuzde: 1 }, "yuzde").miktar), null, "bakiye yoksa yüzdeden miktar çıkmaz");
  t.esit(c(() => gnRiskBagla({ giris: 100, stop: 100, miktar: 3 }, "miktar")), { miktar: 3, riskTutar: null, riskYuzde: null }, "giriş = stop: hesap yok, kaynak kalır");
  t.yakin(c(() => gnRiskBagla({ giris: 200, stop: 210, bakiye: 500, riskYuzde: 2 }, "yuzde").miktar), 1, PAY, "short'ta da fark mutlak (10 → 1 adet)");

  // ─── Form doğrulaması ──────────────────────────────────────────────────────
  const tamam = { girisZamani: "2026-11-10T09:00", parite: "BTCUSDT", yon: "long", giris: 100, stop: 95, hedef: null, cikis: null, cikisZamani: null, maliyet: null };
  const hata = (ek) => c((i) => gnIslemHatasi(i), { ...tamam, ...ek });
  t.esit(hata({}), null, "geçerli açık işlem");
  t.dogru(/altında/.test(hata({ stop: 105 })), "long'da stop girişin üstünde: hata");
  t.dogru(/üstünde/.test(hata({ yon: "short", stop: 95 })), "short'ta stop girişin altında: hata");
  t.dogru(/hedef/.test(hata({ hedef: 90 })), "long'da hedef girişin altında: hata");
  t.dogru(/Çıkış zamanını/.test(hata({ cikis: 110 })), "çıkış var, zaman yok: hata");
  t.dogru(/önce/.test(hata({ cikis: 110, cikisZamani: "2026-11-09T09:00" })), "çıkış girişten önce: hata");
  t.dogru(/fiyatı yok/.test(hata({ cikisZamani: "2026-11-11T09:00" })), "çıkış zamanı var, fiyat yok: hata");
  t.dogru(/Giriş tarihini/.test(hata({ girisZamani: "2026-02-30T10:00" })), "olmayan tarih: hata");
  t.dogru(/Pariteyi/.test(hata({ parite: "" })), "parite boş: hata");
  t.dogru(/Stop/.test(hata({ stop: null })), "stop boş: hata");

  // ─── Bozuk kayıt doğrulaması ───────────────────────────────────────────────
  const D = (h) => c((h) => gnIslemDuzelt(h), h);
  const temel = { id: "a1", girisZamani: "2026-11-10T09:00", parite: " btcusdt ", yon: "long", giris: 100, stop: 95 };
  const d1 = D({ ...temel, hedef: -5, cikis: "110", hesap: "canli", duygu: "mutlu", planaUyum: "belki", girisKalite: 7,
    hatalar: ["FOMO", "FOMO", 3, "", " Erken giriş "], resimler: [{ id: "r1", an: "cikis" }, { id: 5 }, null], fazla: "silinir" });
  t.esit(d1.parite, "BTCUSDT", "parite kırpılır, büyük harf");
  t.esit([d1.hedef, d1.cikis, d1.cikisZamani, d1.hesap, d1.duygu, d1.planaUyum, d1.girisKalite], [null, null, null, null, null, null, null],
    "bozuk isteğe bağlı alanlar boşaltılır (sayı olmayan çıkış = açık)");
  t.esit(d1.hatalar, ["FOMO", "Erken giriş"], "hata etiketleri: tekrar, boş, sayı ayıklanır");
  t.esit(d1.resimler, [{ id: "r1", an: "cikis" }], "resim kimliği olmayan kayıt atılır");
  t.esit("fazla" in d1, false, "bilinmeyen alan atılır");
  for (const [ad, h] of [["boş", null], ["dizi", []], ["metin", "x"], ["id yok", { ...temel, id: "" }], ["yön yok", { ...temel, yon: "al" }],
    ["giriş metin", { ...temel, giris: "100" }], ["giriş NaN", { ...temel, giris: NaN }], ["stop ters", { ...temel, stop: 105 }],
    ["tarih bozuk", { ...temel, girisZamani: "2026-13-01T10:00" }], ["tarih yok", { ...temel, girisZamani: undefined }], ["parite yok", { ...temel, parite: "  " }]]) {
    t.esit(D(h), null, `zorunlu alanı bozuk kayıt reddedilir: ${ad}`);
  }
  t.esit(D({ ...temel, cikis: 110, cikisZamani: "bozuk" }).cikisZamani, null, "çıkış fiyatı geçerli, zamanı bozuk: zaman boş, işlem kapalı");

  const vd = c(() => gnVeriDuzelt({
    surum: 1,
    islemler: [{ id: "a", girisZamani: "2026-11-10T09:00", parite: "X", yon: "long", giris: 2, stop: 1 },
      { id: "a", girisZamani: "2026-11-10T09:00", parite: "Y", yon: "long", giris: 2, stop: 1 }, { bozuk: true }],
    gunNotlari: { "2026-11-10": { metin: "not", guncelleme: 1 }, "dün": { metin: "x" }, "2026-11-11": "metin değil" },
    haftalar: { "2026-11-09": { enIyi: "a" }, "2026-11-10": { enIyi: "salı" } },
    etiketler: ["Benim", "Benim", 4],
  }));
  t.esit(vd.veri.islemler.map((i) => i.parite), ["X"], "aynı kimliğin ikincisi ve bozuk kayıt ayıklanır");
  t.esit(Object.keys(vd.veri.gunNotlari), ["2026-11-10"], "geçersiz gün anahtarı ve bozuk not ayıklanır");
  t.esit(Object.keys(vd.veri.haftalar), ["2026-11-09"], "pazartesi olmayan hafta anahtarı ayıklanır");
  t.esit(vd.veri.etiketler, ["Benim"], "etiketler tekilleşir");
  t.esit(vd.bozuk.map((x) => x.tur).sort(), ["hafta", "islem", "islem", "not", "not"], "ayıklananlar bozuk listesinde (silinmez)");
  const vd2 = c(() => gnVeriDuzelt("çöp"));
  t.esit([vd2.veri.islemler.length, vd2.bozuk.length, vd2.bozuk[0].tur], [0, 1, "veri"], "tanınmayan yapı: boş veri, ham nesne korunur");
  t.esit(c(() => gnVeriDuzelt({ islemler: "x" }).bozuk[0].tur), "islemler", "dizi olmayan işlem listesi korunur");

  // ─── İstatistik ────────────────────────────────────────────────────────────
  // Net R'leri çıkış sırasıyla: +2, −1, −1, −1, +3, 0 (başa baş = kayıp), −0,5. 1R = 10, maliyet yok.
  // n = 7, kazanan 2, kaybeden 5 · toplam = 1,5 · beklenti = 1,5/7 · ort. kazanç = 2,5 · ort. kayıp = −3,5/5 = −0,7
  // en uzun kayıp serisi: −1, −1, −1 → 3 (sonda 0, −0,5 → 2) · eğri 2, 1, 0, −1, 2, 2, 1,5 → zirve 2, dip −1: düşüş 3
  // Giriş sırası çıkış sırasından farklı (5. işlem 4.'den önce açıldı): eğri çıkış sırasını izlemeli.
  const I = (id, r, gun, cikisSaat, ek = {}) => ({ id, olusturma: 0, girisZamani: `2026-11-${gun}T09:00`, parite: ek.parite || "BTCUSDT",
    yon: "long", giris: 100, stop: 90, cikis: 100 + 10 * r, cikisZamani: `2026-11-${cikisSaat}`, hatalar: [], resimler: [], duygu: null, planaUyum: null, ...ek });
  const L = [
    I("t1", 2, "02", "02T12:00", { duygu: "sakin", planaUyum: "evet" }),
    I("t2", -1, "03", "03T12:00", { hatalar: ["FOMO"], duygu: "sabirsiz", planaUyum: "hayir" }),
    I("t3", -1, "04", "04T12:00", { hatalar: ["FOMO", "Erken giriş"], duygu: "sabirsiz", planaUyum: "kismen" }),
    I("t4", -1, "06", "06T10:00", { hatalar: ["Stopu oynattım"], duygu: "korku", planaUyum: "hayir", parite: "ETHUSDT" }),
    I("t5", 3, "05", "09T12:00", { duygu: "sakin", planaUyum: "evet", parite: "ETHUSDT" }),
    I("t6", 0, "10", "10T12:00", { hatalar: ["Erken çıkış"], duygu: "sakin", planaUyum: "evet" }),
    I("t7", -0.5, "11", "11T12:00", { hatalar: ["Erken çıkış"] }),
    { ...I("t8", 0, "12", "12T12:00", { planaUyum: "evet" }), cikis: null, cikisZamani: null },   // açık
  ];
  const s = c((l) => gnIstatistik(l), L);
  t.esit([s.n, s.acik, s.kazanan, s.kaybeden], [7, 1, 2, 5], "sayılar (açık işlem sayılmaz)");
  t.yakin(s.toplamR, 1.5, PAY, "toplam net R");
  t.yakin(s.kazanma, 2 / 7, PAY, "kazanma oranı (başa baş kayıp)");
  t.yakin(s.beklenti, 1.5 / 7, PAY, "beklenti = toplam ÷ n");
  t.yakin(s.kazanma * s.ortKazanc + (1 - s.kazanma) * s.ortKayip, s.beklenti, PAY, "beklenti = k × ort.kazanç + (1 − k) × ort.kayıp");
  t.yakin(s.ortKazanc, 2.5, PAY, "ortalama kazanç");
  t.yakin(s.ortKayip, -0.7, PAY, "ortalama kayıp");
  t.esit(s.enUzunKayip, 3, "en uzun kayıp serisi");
  t.esit(s.egri.map((e) => e.id), ["t1", "t2", "t3", "t4", "t5", "t6", "t7"], "eğri çıkış sırasıyla");
  t.esit(s.egri.map((e) => Math.round(e.toplam * 10) / 10), [2, 1, 0, -1, 2, 2, 1.5], "eğri birikimli");
  t.yakin(s.enBuyukDusus, 3, PAY, "en büyük düşüş (zirve 2 → dip −1)");
  t.esit(s.uyum, { evet: 4, kismen: 1, hayir: 2, cevapli: 7, oran: 4 / 7 }, "plana uyum (açık işlem dahil)");
  t.esit(s.hatalar.map((h) => [h.etiket, h.n, Math.round(h.toplamR * 10) / 10]),
    [["FOMO", 2, -2], ["Erken giriş", 1, -1], ["Stopu oynattım", 1, -1], ["Erken çıkış", 2, -0.5]], "hata etiketine göre toplam R, en çok götüren önce");
  t.esit(s.duygular.map((d) => [d.duygu, d.n]), [["sakin", 3], ["sabirsiz", 2], ["korku", 1]], "duygu dökümü listedeki sırayla");
  t.yakin(s.duygular[0].ortR, 5 / 3, PAY, "sakin: (2 + 3 + 0) ÷ 3");
  t.yakin(s.duygular[1].ortR, -1, PAY, "sabırsız: ortalama −1");
  t.esit([s.pnl, s.pnlEksik], [0, 7], "miktarsız işlemlerde tutar bilinmez");
  const bos = c(() => gnIstatistik([]));
  t.esit([bos.n, bos.kazanma, bos.beklenti, bos.ortKazanc, bos.enUzunKayip, bos.uyum.oran], [0, null, null, null, 0, null], "boş listede bölme yok");
  const dok = c((l) => gnDokum(l, (i) => i.parite).map((d) => [d.anahtar, d.ist.n, Math.round(d.ist.toplamR * 10) / 10]), L);
  t.esit(dok, [["BTCUSDT", 5, -0.5], ["ETHUSDT", 2, 2]], "pariteye göre döküm (çoktan aza)");
  // Kaba kuvvet: rastgele 200 işlemde seri ve düşüş bağımsız hesapla aynı.
  const rast = Array.from({ length: 200 }, (_, k) => Math.round(Math.sin(k * 12.9898) * 43758.5453 % 3 * 100) / 100);
  const L2 = rast.map((r, k) => I("r" + k, r, "02", `02T${String(Math.floor(k / 60)).padStart(2, "0")}:${String(k % 60).padStart(2, "0")}`));
  const s2 = c((l) => gnIstatistik(l), L2);
  let seri = 0, enUzun = 0, top = 0, zirve = 0, dusus = 0;
  for (const r of rast) { if (r > 0) seri = 0; else enUzun = Math.max(enUzun, ++seri); top += r; zirve = Math.max(zirve, top); dusus = Math.max(dusus, zirve - top); }
  t.esit(s2.enUzunKayip, enUzun, "rastgele 200 işlem: kayıp serisi bağımsız hesapla aynı");
  t.yakin(s2.enBuyukDusus, dusus, 1e-6, "rastgele 200 işlem: düşüş bağımsız hesapla aynı");
  t.yakin(s2.toplamR, top, 1e-6, "rastgele 200 işlem: toplam");

  // ─── Süzgeç ────────────────────────────────────────────────────────────────
  const S = (f) => c((l, f) => gnSuz(l, f).map((i) => i.id), L, f);
  t.esit(S({ parite: "ETHUSDT" }), ["t4", "t5"], "pariteye göre");
  t.esit(S({ bas: "2026-11-05", bit: "2026-11-06" }), ["t4", "t5"], "tarih aralığı (iki uç dahil, giriş gününe göre)");
  t.esit(S({ yon: "short" }), [], "yöne göre");
  t.esit(c(() => gnSuz([{ id: "x", girisZamani: "2026-11-01T00:00", stratejiId: "", stratejiAd: "Spring" }, { id: "y", girisZamani: "2026-11-01T00:00", stratejiId: "s1" }], { strateji: "ad:spring" }).map((i) => i.id)), ["x"], "serbest yazı strateji, büyük/küçük harf duyarsız");
  t.esit(c(() => gnStratejiAnahtari({ stratejiId: "", stratejiAd: "" })), "yok", "stratejisiz anahtar");

  // ─── Tarih, hafta, takvim, akış ────────────────────────────────────────────
  t.esit(c(() => [gnHaftaBasi("2026-11-15"), gnHaftaBasi("2026-11-09"), gnHaftaBasi("2027-01-01")]), ["2026-11-09", "2026-11-09", "2026-12-28"], "haftanın pazartesisi (yıl dönümünde de)");
  t.esit(c(() => [gnDonemAraligi({ tur: "ay", ay: "2026-02" }).bit, gnDonemAraligi({ tur: "ay", ay: "2028-02" }).bit, gnDonemAraligi({ tur: "hafta", bas: "2026-12-28" }).bit]),
    ["2026-02-28", "2028-02-29", "2027-01-03"], "dönem sonları (artık yıl, yıl dönümü)");
  t.esit(c(() => [gnAyEkle("2026-12", 1), gnAyEkle("2026-01", -1), gnDakika("2026-11-10T00:01") - gnDakika("2026-11-09T23:59")]), ["2027-01", "2025-12", 2], "ay ekleme, gece yarısı farkı");
  // Kasım 2026: 1'i pazar → ızgara 26 Ekim pazartesi başlar; 30'u pazartesi → 6 Aralık'ta biter: 6 hafta.
  const tk = c((l) => gnTakvim("2026-11", l, { "2026-11-10": { metin: "işlem yok, sabrettim" } }), L);
  t.esit([tk.length, tk[0][0].gun, tk[0][0].buAy, tk[5][6].gun], [6, "2026-10-26", false, "2026-12-06"], "Kasım 2026 ızgarası");
  const hucre = (g) => tk.flat().find((x) => x.gun === g);
  t.esit([hucre("2026-11-05").n, hucre("2026-11-05").netR], [1, 3], "hücre: işlem açıldığı güne yazılır (5'inde açılıp 9'unda kapanan)");
  t.esit([hucre("2026-11-12").n, hucre("2026-11-12").acik], [0, 1], "açık işlem ayrı sayılır");
  t.esit([hucre("2026-11-10").not, hucre("2026-11-11").not], [true, false], "gün notu işareti");
  const ak = c((l) => gnAkis(l, { "2026-11-20": { metin: "bugün işlem almadım" }, "2026-11-21": { metin: "  " } }), L);
  t.esit(ak.map((g) => g.gun).slice(0, 3), ["2026-11-20", "2026-11-12", "2026-11-11"], "akış: en yeni gün üstte; yalnız notlu gün de var; boş not yok");
  t.esit(ak[0].islemler.length, 0, "yalnız notlu günde işlem yok");
  t.esit(c(() => gnSonPariteler([{ parite: "A", olusturma: 1 }, { parite: "B", olusturma: 3 }, { parite: "A", olusturma: 2 }])), ["B", "A"], "son kullanılan pariteler");

  // ─── Birleştirme ve yedek doğrulama ────────────────────────────────────────
  const islem = (id, g, parite = "X") => ({ id, olusturma: 1, guncelleme: g, girisZamani: "2026-11-10T09:00", parite, yon: "long", giris: 2, stop: 1, hatalar: [], resimler: [] });
  const mevcut = { surum: 1, islemler: [islem("a", 5, "eski"), islem("b", 5)], gunNotlari: { "2026-11-10": { metin: "m", guncelleme: 5 } }, haftalar: {}, etiketler: ["E1"] };
  const gelen = { surum: 1, islemler: [islem("a", 9, "yeni"), islem("b", 1, "eskimiş"), islem("c", 1)], gunNotlari: { "2026-11-10": { metin: "g", guncelleme: 1 }, "2026-11-11": { metin: "y", guncelleme: 1 } }, haftalar: { "2026-11-09": { enIyi: "x", enPahali: "", degisiklik: "", guncelleme: 1 } }, etiketler: ["E1", "E2"] };
  const bir = c((m, g) => gnBirlestir(m, g), mevcut, gelen);
  t.esit(bir.veri.islemler.map((i) => i.id + ":" + i.parite).sort(), ["a:yeni", "b:X", "c:X"], "aynı kimlikte daha yeni güncellenen kalır");
  t.esit(bir.ozet, { yeni: 1, guncellenen: 1, korunan: 1, notYeni: 1, notGuncellenen: 0, haftaYeni: 1, haftaGuncellenen: 0 }, "birleştirme özeti");
  t.esit([bir.veri.gunNotlari["2026-11-10"].metin, bir.veri.etiketler], ["m", ["E1", "E2"]], "eski not daha yeniyse kalır; etiketler birleşir");
  t.esit(mevcut.islemler[0].parite, "eski", "birleştirme girdiyi değiştirmez");

  const coz = (n) => { try { return c((n) => gnYedekCoz(n), n); } catch (e) { return { hata: e.message }; } };
  t.dogru(/Defter/.test(coz({ stratejiler: [], islemler: [] }).hata), "Defter yedeği tanınır ve yönlendirilir");
  t.dogru(/günlük yedeği değil/.test(coz({ foo: 1 }).hata), "tanınmayan dosya reddedilir");
  t.dogru(/daha yeni/.test(coz({ uygulama: "gunluk", surum: 99, veri: {} }).hata), "yeni sürüm yedeği reddedilir");
  const y = coz({ uygulama: "gunluk", surum: 1, tarih: "2026-11-15T10:00:00Z", veri: gelen, ayar: { bakiye: { demo: 100 } },
    resimler: [{ id: "r1", veri: "data:image/png;base64,AAAA" }, { id: "r2", veri: "javascript:alert(1)" }, { id: 3, veri: "data:image/png;base64,AA" }] });
  t.esit([y.veri.islemler.length, y.resimler.map((r) => r.id), y.ayar.bakiye.demo], [3, ["r1"], 100], "geçerli yedek: resimlerden yalnızca data:image olanlar");

  // ─── CSV ───────────────────────────────────────────────────────────────────
  const csv = c(() => gnCsv([
    { id: "z", olusturma: 0, girisZamani: "2026-11-10T09:00", parite: "BTCUSDT", yon: "long", giris: 100, stop: 95, hedef: 115, cikis: 110, cikisZamani: "2026-11-11T12:30",
      miktar: 10, bakiye: 1000, maliyet: 2, stratejiAd: "Spring; v2", zd: "4h", hesap: "funded", planNeden: '=HYPERLINK("x")', planGecersizlik: "", ders: 'çok "erken"\nçıktım',
      planaUyum: "kismen", girisKalite: 4, duygu: "sabirsiz", hatalar: ["FOMO", "Erken çıkış"], resimler: [] },
  ]));
  const satirlar = csv.trim().split("\r\n");
  t.esit(satirlar[0].split(";").length, 27, "CSV başlığı 27 sütun");
  t.dogru(satirlar[1].startsWith("2026-11-10 09:00;BTCUSDT;Long;Funded;\"Spring; v2\";4h;100;95;115;110;2026-11-11 12:30;10;50;5;2;3;2;1,96;98;1650;Kısmen;4;Sabırsız;FOMO, Erken çıkış;"),
    "CSV satırı: noktalı virgül, ondalık virgül, hesaplanan alanlar, ayırıcı içeren alan tırnaklı");
  t.dogru(csv.includes(`"'=HYPERLINK(""x"")"`), "formül gibi başlayan yazı ' ile etkisizleşir, tırnaklar ikilenir");
  t.dogru(csv.includes('"çok ""erken""\nçıktım"'), "satır sonu içeren alan tırnak içinde");
};
