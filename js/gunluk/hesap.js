"use strict";

// Trade günlüğünün saf hesapları. DOM'a, tarayıcı deposuna, saate dokunmaz; yalnızca verilen düz nesnelerle
// çalışır ve girdisini değiştirmez. Tarayıcısız sınanır (test/takimlar/gunluk-hesap.test.js).
//
// ─── İşlem kaydı (şema sürümü GN_SURUM) ──────────────────────────────────────
//   id, olusturma, guncelleme (ms)
//   girisZamani  "YYYY-MM-DDTHH:MM" yerel saat (datetime-local kutusunun değeri; saat dilimi yok, Türkiye saati)
//   parite       "BTCUSDT" (büyük harf, serbest yazı)
//   yon          "long" | "short"
//   giris, stop  fiyat; stop İLK stoptur, 1R = |giris − stop| (stop sonradan taşınsa da R bundan ölçülür)
//   hedef        fiyat | null
//   miktar       pozisyon büyüklüğü (adet; fiyat farkı × miktar = para) | null
//   bakiye       işlem anındaki hesap bakiyesi (risk yüzdesi bundan; bakiye sonradan değişse de eski işlem değişmez) | null
//   maliyet      komisyon + diğer maliyetler, para cinsinden | null
//   cikis, cikisZamani   ikisi de boşsa işlem AÇIK
//   stratejiId   Defter'deki stratejinin id'si ("" = yok) · stratejiAd: o anki adı ya da serbest yazı
//   zd, hesap ("demo" | "funded" | "gercek")
//   planNeden, planGecersizlik, ders   serbest yazı
//   planaUyum ("evet" | "kismen" | "hayir"), girisKalite (1–5), duygu (GN_DUYGULAR), hatalar ([etiket])
//   resimler     [{ id, an: "giris" | "cikis" }]  resmin kendisi IndexedDB'de, burada yalnızca kimliği
//
// Bir işlem açıldığı güne aittir (akış, takvim, dönem, haftalık değerlendirme). Sermaye eğrisi çıkış sırasıyla çizilir.
// Kazanç: net R > 0. Net R'si sıfır ya da eksi olan kapalı işlem kayıp sayılır (Defter'le aynı kural).

const GN_SURUM = 1;
const GN_HESAPLAR = ["demo", "funded", "gercek"];
const GN_HESAP_ADI = { demo: "Demo", funded: "Funded", gercek: "Gerçek" };
const GN_DUYGULAR = ["sakin", "sabirsiz", "korku", "intikam", "asiri-guven", "kararsiz"];
const GN_DUYGU_ADI = { sakin: "Sakin", sabirsiz: "Sabırsız", korku: "Korku", intikam: "İntikam", "asiri-guven": "Aşırı güven", kararsiz: "Kararsız" };
const GN_UYUMLAR = ["evet", "kismen", "hayir"];
const GN_UYUM_ADI = { evet: "Evet", kismen: "Kısmen", hayir: "Hayır" };
const GN_HATALAR = ["Erken giriş", "Stopu oynattım", "Erken çıkış", "Plansız işlem", "Fazla risk", "FOMO", "Kural dışı"];
const GN_ZAMAN_DILIMLERI = ["3m", "5m", "15m", "30m", "1h", "90m", "2h", "4h", "6h", "12h", "1D", "1W"];
const GN_PAY = 1e-9;

// ─── Küçük yardımcılar ───────────────────────────────────────────────────────
const gnSayi = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
const gnPozitif = (x) => { const s = gnSayi(x); return s != null && s > 0 ? s : null; };
const gnYonKatsayi = (yon) => (yon === "short" ? -1 : 1);
const gnMetin = (s, sinir = 5000) => (typeof s === "string" ? s.slice(0, sinir) : "");
const gnKucuk = (s) => String(s ?? "").toLocaleLowerCase("tr");

// "YYYY-MM-DDTHH:MM" (saniye olabilir) geçerli bir tarih-saat mi.
function gnZamanGecerli(s) {
  if (typeof s !== "string") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/.exec(s);
  if (!m) return false;
  const [y, a, g, sa, dk] = m.slice(1).map(Number);
  const t = new Date(Date.UTC(y, a - 1, g, sa, dk));
  return t.getUTCFullYear() === y && t.getUTCMonth() === a - 1 && t.getUTCDate() === g && sa < 24 && dk < 60;
}
const gnGunGecerli = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && gnZamanGecerli(s + "T00:00");

// Tarih-saati dakikaya çevirir (saat dilimsiz: iki zamanın farkı için). Geçersizde null.
function gnDakika(s) {
  if (!gnZamanGecerli(s)) return null;
  const [g, sa] = s.split("T");
  const [y, a, d] = g.split("-").map(Number);
  const [h, m] = sa.split(":").map(Number);
  return Date.UTC(y, a - 1, d, h, m) / 60000;
}
const gnGun = (zaman) => String(zaman).slice(0, 10);
const gnAy = (gun) => String(gun).slice(0, 7);

function gnGunEkle(gun, n) {
  const [y, a, d] = gun.split("-").map(Number);
  const t = new Date(Date.UTC(y, a - 1, d + n));
  return t.toISOString().slice(0, 10);
}
// 0 = pazartesi … 6 = pazar
function gnHaftaGunu(gun) {
  const [y, a, d] = gun.split("-").map(Number);
  return (new Date(Date.UTC(y, a - 1, d)).getUTCDay() + 6) % 7;
}
// Haftanın anahtarı: o haftanın pazartesisi ("2026-11-09").
const gnHaftaBasi = (gun) => gnGunEkle(gun, -gnHaftaGunu(gun));
function gnAyEkle(ay, n) {
  const [y, a] = ay.split("-").map(Number);
  const t = new Date(Date.UTC(y, a - 1 + n, 1));
  return t.toISOString().slice(0, 7);
}
function gnAyGunSayisi(ay) {
  const [y, a] = ay.split("-").map(Number);
  return new Date(Date.UTC(y, a, 0)).getUTCDate();
}

// ─── Risk ve pozisyon büyüklüğü ──────────────────────────────────────────────
// Üç kutu birbirine bağlı: miktar (adet), risk tutarı (para), risk yüzdesi (bakiyenin). kaynak hangisi
// yazıldıysa öbür ikisi ondan hesaplanır. Risk tutarı = miktar × |giriş − stop|; yüzde = tutar ÷ bakiye × 100.
// Hesaplanamayan alan null döner (ör. bakiye yoksa yüzde). Geçersiz giriş/stopta hepsi kaynağı korur.
function gnRiskBagla({ giris, stop, miktar, riskTutar, riskYuzde, bakiye }, kaynak) {
  const fark = gnSayi(giris) != null && gnSayi(stop) != null ? Math.abs(giris - stop) : null;
  const b = gnPozitif(bakiye);
  const sonuc = { miktar: gnPozitif(miktar), riskTutar: gnPozitif(riskTutar), riskYuzde: gnPozitif(riskYuzde) };
  if (!fark) return sonuc;
  if (kaynak === "miktar") {
    sonuc.riskTutar = sonuc.miktar != null ? sonuc.miktar * fark : null;
  } else if (kaynak === "tutar") {
    sonuc.miktar = sonuc.riskTutar != null ? sonuc.riskTutar / fark : null;
  } else if (kaynak === "yuzde") {
    sonuc.riskTutar = sonuc.riskYuzde != null && b ? (b * sonuc.riskYuzde) / 100 : null;
    sonuc.miktar = sonuc.riskTutar != null ? sonuc.riskTutar / fark : null;
  }
  if (kaynak !== "yuzde") sonuc.riskYuzde = sonuc.riskTutar != null && b ? (sonuc.riskTutar / b) * 100 : null;
  return sonuc;
}

// ─── Tek işlemin hesabı ──────────────────────────────────────────────────────
// Dönüş:
//   risk1      |giriş − ilk stop| (fiyat)
//   planRR     (hedef − giriş) ÷ 1R, yönlü; hedef yoksa null
//   acik       çıkış fiyatı yok
//   brutR      (çıkış − giriş) ÷ 1R, yönlü
//   riskTutar  miktar × 1R; riskYuzde: bakiyenin yüzdesi
//   maliyetR   maliyet ÷ risk tutarı (maliyet para cinsinden; miktar yoksa R'ye çevrilemez: null, maliyetCevrilemedi)
//   netR       brutR − maliyetR (maliyet yoksa ya da çevrilemezse brutR)
//   pnl        (çıkış − giriş) × miktar, yönlü, − maliyet; miktar yoksa null
//   sure       çıkış − giriş, dakika; zaman yoksa null
//   kazanc     netR > 0 (açık işlemde null)
function gnIslemHesapla(i) {
  const k = gnYonKatsayi(i.yon);
  const risk1 = Math.abs(i.giris - i.stop);
  const gecerli = risk1 > GN_PAY;
  const planRR = gecerli && gnSayi(i.hedef) != null ? (k * (i.hedef - i.giris)) / risk1 : null;
  const acik = gnSayi(i.cikis) == null;
  const miktar = gnPozitif(i.miktar);
  const riskTutar = miktar != null && gecerli ? miktar * risk1 : null;
  const bakiye = gnPozitif(i.bakiye);
  const riskYuzde = riskTutar != null && bakiye ? (riskTutar / bakiye) * 100 : null;
  const maliyet = gnSayi(i.maliyet) != null && i.maliyet > 0 ? i.maliyet : null;
  const maliyetR = maliyet == null ? null : riskTutar ? maliyet / riskTutar : null;
  const sonuc = {
    risk1, planRR, acik, riskTutar, riskYuzde, maliyet, maliyetR,
    maliyetCevrilemedi: maliyet != null && maliyetR == null,
    brutR: null, netR: null, pnl: null, sure: null, kazanc: null,
  };
  if (acik || !gecerli) return sonuc;
  sonuc.brutR = (k * (i.cikis - i.giris)) / risk1;
  sonuc.netR = sonuc.brutR - (maliyetR || 0);
  sonuc.pnl = miktar != null ? k * (i.cikis - i.giris) * miktar - (maliyet || 0) : null;
  const a = gnDakika(i.girisZamani), b = gnDakika(i.cikisZamani);
  sonuc.sure = a != null && b != null ? b - a : null;
  sonuc.kazanc = sonuc.netR > GN_PAY;
  return sonuc;
}

// Formdan gelen işlemin hatası (kullanıcıya gösterilecek cümle) ya da null.
function gnIslemHatasi(i) {
  if (!gnZamanGecerli(i.girisZamani)) return "Giriş tarihini ve saatini gir.";
  if (!i.parite) return "Pariteyi yaz (ör. BTCUSDT).";
  if (i.yon !== "long" && i.yon !== "short") return "Yönü seç: Long ya da Short.";
  if (gnPozitif(i.giris) == null) return "Giriş fiyatını gir.";
  if (gnPozitif(i.stop) == null) return "Stop fiyatını gir; R onunla ölçülür.";
  const k = gnYonKatsayi(i.yon);
  if (k * (i.giris - i.stop) <= GN_PAY) return i.yon === "long" ? "Long'da stop girişin altında olmalı." : "Short'ta stop girişin üstünde olmalı.";
  if (i.hedef != null && k * (i.hedef - i.giris) <= GN_PAY) return i.yon === "long" ? "Long'da hedef girişin üstünde olmalı." : "Short'ta hedef girişin altında olmalı.";
  if (i.cikis != null && gnPozitif(i.cikis) == null) return "Çıkış fiyatı sıfırdan büyük olmalı.";
  if (i.cikis != null && !gnZamanGecerli(i.cikisZamani)) return "Çıkış zamanını gir.";
  if (i.cikis == null && i.cikisZamani) return "Çıkış zamanı var ama çıkış fiyatı yok.";
  if (i.cikis != null && gnDakika(i.cikisZamani) < gnDakika(i.girisZamani)) return "Çıkış zamanı girişten önce olamaz.";
  if (i.maliyet != null && !(i.maliyet >= 0)) return "Maliyet eksi olamaz.";
  return null;
}

// ─── Doğrulama (depodan ya da yedekten okunan ham kayıt) ─────────────────────
// Kullanılabilir işlem nesnesi ya da null. Bilinmeyen alanlar atılır; bozuk isteğe bağlı alan boşaltılır;
// zorunlu alanı (id, zaman, parite, yön, giriş, doğru taraftaki stop) bozuk kayıt null döner (çağıran saklar).
function gnIslemDuzelt(h) {
  if (!h || typeof h !== "object" || Array.isArray(h)) return null;
  const id = typeof h.id === "string" && h.id.trim() ? h.id.trim().slice(0, 64) : null;
  const yon = h.yon === "long" || h.yon === "short" ? h.yon : null;
  const giris = gnPozitif(h.giris), stop = gnPozitif(h.stop);
  const parite = typeof h.parite === "string" ? h.parite.trim().toLocaleUpperCase("tr").slice(0, 32) : "";
  if (!id || !yon || giris == null || stop == null || !parite || !gnZamanGecerli(h.girisZamani)) return null;
  if (gnYonKatsayi(yon) * (giris - stop) <= GN_PAY) return null;
  const cikis = gnPozitif(h.cikis);
  const etiketler = Array.isArray(h.hatalar)
    ? [...new Set(h.hatalar.filter((e) => typeof e === "string" && e.trim()).map((e) => e.trim().slice(0, 40)))].slice(0, 20)
    : [];
  const resimler = Array.isArray(h.resimler)
    ? h.resimler.filter((r) => r && typeof r.id === "string" && r.id).map((r) => ({ id: r.id.slice(0, 64), an: r.an === "cikis" ? "cikis" : "giris" }))
    : [];
  return {
    id, olusturma: gnSayi(h.olusturma) ?? 0, guncelleme: gnSayi(h.guncelleme) ?? gnSayi(h.olusturma) ?? 0,
    girisZamani: h.girisZamani.slice(0, 16), parite, yon, giris, stop,
    hedef: gnPozitif(h.hedef), miktar: gnPozitif(h.miktar), bakiye: gnPozitif(h.bakiye),
    maliyet: gnSayi(h.maliyet) != null && h.maliyet >= 0 ? h.maliyet : null,
    cikis, cikisZamani: cikis != null && gnZamanGecerli(h.cikisZamani) ? h.cikisZamani.slice(0, 16) : null,
    stratejiId: typeof h.stratejiId === "string" ? h.stratejiId.slice(0, 64) : "",
    stratejiAd: gnMetin(h.stratejiAd, 80).trim(),
    zd: gnMetin(h.zd, 8).trim(),
    hesap: GN_HESAPLAR.includes(h.hesap) ? h.hesap : null,
    planNeden: gnMetin(h.planNeden), planGecersizlik: gnMetin(h.planGecersizlik), ders: gnMetin(h.ders),
    planaUyum: GN_UYUMLAR.includes(h.planaUyum) ? h.planaUyum : null,
    girisKalite: Number.isInteger(h.girisKalite) && h.girisKalite >= 1 && h.girisKalite <= 5 ? h.girisKalite : null,
    duygu: GN_DUYGULAR.includes(h.duygu) ? h.duygu : null,
    hatalar: etiketler, resimler,
  };
}

function gnNotDuzelt(h) {
  if (!h || typeof h !== "object" || typeof h.metin !== "string") return null;
  return { metin: h.metin.slice(0, 5000), guncelleme: gnSayi(h.guncelleme) ?? 0 };
}
function gnHaftaDuzelt(h) {
  if (!h || typeof h !== "object" || Array.isArray(h)) return null;
  return { enIyi: gnMetin(h.enIyi), enPahali: gnMetin(h.enPahali), degisiklik: gnMetin(h.degisiklik), guncelleme: gnSayi(h.guncelleme) ?? 0 };
}

const gnBosVeri = () => ({ surum: GN_SURUM, islemler: [], gunNotlari: {}, haftalar: {}, etiketler: [] });

// Bütün veri yapısını doğrular. { veri, bozuk: [{ tur, kayit }] }: bozuk kayıtlar atılmaz, çağıran saklar.
// Yapının kendisi tanınmıyorsa veri boştur ve ham nesne bozuk listesindedir.
function gnVeriDuzelt(ham) {
  const veri = gnBosVeri(), bozuk = [];
  if (!ham || typeof ham !== "object" || Array.isArray(ham)) {
    if (ham != null) bozuk.push({ tur: "veri", kayit: ham });
    return { veri, bozuk };
  }
  const goruldu = new Set();
  for (const h of Array.isArray(ham.islemler) ? ham.islemler : []) {
    const i = gnIslemDuzelt(h);
    if (!i || goruldu.has(i.id)) { bozuk.push({ tur: "islem", kayit: h }); continue; }
    goruldu.add(i.id);
    veri.islemler.push(i);
  }
  if (ham.islemler != null && !Array.isArray(ham.islemler)) bozuk.push({ tur: "islemler", kayit: ham.islemler });
  const nesne = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
  for (const [gun, n] of Object.entries(nesne(ham.gunNotlari))) {
    const d = gnGunGecerli(gun) ? gnNotDuzelt(n) : null;
    if (d) veri.gunNotlari[gun] = d; else bozuk.push({ tur: "not", gun, kayit: n });
  }
  for (const [hafta, h] of Object.entries(nesne(ham.haftalar))) {
    const d = gnGunGecerli(hafta) && gnHaftaGunu(hafta) === 0 ? gnHaftaDuzelt(h) : null;
    if (d) veri.haftalar[hafta] = d; else bozuk.push({ tur: "hafta", hafta, kayit: h });
  }
  veri.etiketler = Array.isArray(ham.etiketler)
    ? [...new Set(ham.etiketler.filter((e) => typeof e === "string" && e.trim()).map((e) => e.trim().slice(0, 40)))]
    : [];
  return { veri, bozuk };
}

// ─── Süzgeç ──────────────────────────────────────────────────────────────────
// Strateji anahtarı: Defter'deki stratejiye bağlıysa "id:<id>", serbest yazıysa "ad:<küçük harf ad>", yoksa "yok".
const gnStratejiAnahtari = (i) => (i.stratejiId ? "id:" + i.stratejiId : i.stratejiAd ? "ad:" + gnKucuk(i.stratejiAd) : "yok");

// filtre: { hesap, strateji, parite, yon, bas, bit } — boş/"" alan süzmez. bas/bit: "YYYY-MM-DD" (ikisi de dahil).
function gnSuz(islemler, f = {}) {
  return islemler.filter((i) => {
    const gun = gnGun(i.girisZamani);
    return (!f.hesap || i.hesap === f.hesap) &&
      (!f.strateji || gnStratejiAnahtari(i) === f.strateji) &&
      (!f.parite || i.parite === f.parite) &&
      (!f.yon || i.yon === f.yon) &&
      (!f.bas || gun >= f.bas) && (!f.bit || gun <= f.bit);
  });
}

// Zaman sırası (eski → yeni): girişe göre; aynı dakikada giriliş sırasına göre.
const gnGirisSirasi = (a, b) => a.girisZamani.localeCompare(b.girisZamani) || a.olusturma - b.olusturma;
const gnCikisSirasi = (a, b) =>
  (a.cikisZamani || a.girisZamani).localeCompare(b.cikisZamani || b.girisZamani) || gnGirisSirasi(a, b);

// ─── İstatistik ──────────────────────────────────────────────────────────────
// Yalnızca kapalı işlemler sayılır; açıklar `acik` sayısında. Dönüş:
//   n, acik, kazanan, kaybeden, kazanma (0–1), toplamR, ortKazanc (kazananların ort. net R'si), ortKayip
//   (kaybedenlerin, ≤ 0), beklenti (işlem başına net R = toplamR ÷ n), enUzunKayip (art arda kayıp; çıkış
//   sırasıyla), egri ([{ id, r, toplam }] çıkış sırasıyla), enBuyukDusus (zirveden en derin iniş, R; ≥ 0),
//   pnl (miktarı olan işlemlerin kâr/zarar toplamı), pnlEksik (miktarı olmadığı için tutarı bilinmeyen işlem),
//   uyum { evet, kismen, hayir, cevapli, oran (evet ÷ cevaplı) } (açık işlemler de sayılır: plan girişte bellidir),
//   hatalar [{ etiket, n, toplamR, ortR }] en çok götürenden başlayarak, duygular [{ duygu, n, toplamR, ortR }].
function gnIstatistik(islemler) {
  const kapali = islemler.filter((i) => gnSayi(i.cikis) != null).sort(gnCikisSirasi);
  const h = new Map(kapali.map((i) => [i, gnIslemHesapla(i)]));
  const s = {
    n: kapali.length, acik: islemler.length - kapali.length, kazanan: 0, kaybeden: 0, kazanma: null,
    toplamR: 0, ortKazanc: null, ortKayip: null, beklenti: null, enUzunKayip: 0, egri: [], enBuyukDusus: 0,
    pnl: 0, pnlEksik: 0, uyum: { evet: 0, kismen: 0, hayir: 0, cevapli: 0, oran: null }, hatalar: [], duygular: [],
  };
  let kazancTop = 0, kayipTop = 0, seri = 0, zirve = 0;
  for (const i of kapali) {
    const r = h.get(i).netR;
    s.toplamR += r;
    if (r > GN_PAY) { s.kazanan++; kazancTop += r; seri = 0; } else { s.kaybeden++; kayipTop += r; seri++; s.enUzunKayip = Math.max(s.enUzunKayip, seri); }
    zirve = Math.max(zirve, s.toplamR);
    s.enBuyukDusus = Math.max(s.enBuyukDusus, zirve - s.toplamR);
    s.egri.push({ id: i.id, r, toplam: s.toplamR });
    if (h.get(i).pnl != null) s.pnl += h.get(i).pnl; else s.pnlEksik++;
  }
  if (s.n) {
    s.kazanma = s.kazanan / s.n;
    s.beklenti = s.toplamR / s.n;
    s.ortKazanc = s.kazanan ? kazancTop / s.kazanan : null;
    s.ortKayip = s.kaybeden ? kayipTop / s.kaybeden : null;
  }
  for (const i of islemler) if (i.planaUyum) { s.uyum[i.planaUyum]++; s.uyum.cevapli++; }
  if (s.uyum.cevapli) s.uyum.oran = s.uyum.evet / s.uyum.cevapli;

  const grup = (anahtarlar) => {
    const m = new Map();
    for (const i of kapali) for (const a of anahtarlar(i)) {
      const g = m.get(a) || { n: 0, toplamR: 0 };
      g.n++; g.toplamR += h.get(i).netR;
      m.set(a, g);
    }
    return [...m].map(([a, g]) => ({ a, n: g.n, toplamR: g.toplamR, ortR: g.toplamR / g.n }));
  };
  s.hatalar = grup((i) => i.hatalar || []).map(({ a, ...g }) => ({ etiket: a, ...g }))
    .sort((x, y) => x.toplamR - y.toplamR || y.n - x.n || x.etiket.localeCompare(y.etiket, "tr"));
  s.duygular = grup((i) => (i.duygu ? [i.duygu] : [])).map(({ a, ...g }) => ({ duygu: a, ...g }))
    .sort((x, y) => GN_DUYGULAR.indexOf(x.duygu) - GN_DUYGULAR.indexOf(y.duygu));
  return s;
}

// Anahtar işlevine göre döküm: [{ anahtar, ist }] işlem sayısına göre çoktan aza (yalnızca kapalısı olanlar).
function gnDokum(islemler, anahtar) {
  const m = new Map();
  for (const i of islemler) {
    const a = anahtar(i);
    if (!m.has(a)) m.set(a, []);
    m.get(a).push(i);
  }
  return [...m].map(([a, l]) => ({ anahtar: a, ornek: l[0], ist: gnIstatistik(l) }))
    .filter((d) => d.ist.n > 0)
    .sort((x, y) => y.ist.n - x.ist.n || y.ist.toplamR - x.ist.toplamR);
}

// ─── Dönem ve takvim ─────────────────────────────────────────────────────────
// Dönem: { tur: "hafta", bas: pazartesi } | { tur: "ay", ay: "YYYY-MM" } | { tur: "tumu" } → { bas, bit } ya da {}.
function gnDonemAraligi(d) {
  if (d.tur === "hafta") return { bas: d.bas, bit: gnGunEkle(d.bas, 6) };
  if (d.tur === "ay") return { bas: d.ay + "-01", bit: d.ay + "-" + String(gnAyGunSayisi(d.ay)).padStart(2, "0") };
  return {};
}

// Aylık ızgara: pazartesiden başlayan haftalar; her hücre { gun, buAy, n (kapalı), acik, netR, not }.
function gnTakvim(ay, islemler, gunNotlari = {}) {
  const ilk = ay + "-01";
  const bas = gnHaftaBasi(ilk);
  const sonGun = ay + "-" + String(gnAyGunSayisi(ay)).padStart(2, "0");
  const bit = gnGunEkle(gnHaftaBasi(sonGun), 6);
  const gunler = new Map();
  for (const i of islemler) {
    const g = gnGun(i.girisZamani);
    if (g < bas || g > bit) continue;
    const c = gunler.get(g) || { n: 0, acik: 0, netR: 0 };
    const hs = gnIslemHesapla(i);
    if (hs.acik) c.acik++; else { c.n++; c.netR += hs.netR; }
    gunler.set(g, c);
  }
  const haftalar = [];
  for (let g = bas; g <= bit; g = gnGunEkle(g, 7)) {
    const hafta = [];
    for (let k = 0; k < 7; k++) {
      const gun = gnGunEkle(g, k);
      const c = gunler.get(gun) || { n: 0, acik: 0, netR: 0 };
      hafta.push({ gun, buAy: gnAy(gun) === ay, ...c, not: !!gunNotlari[gun]?.metin?.trim() });
    }
    haftalar.push(hafta);
  }
  return haftalar;
}

// Akış: gün gün gruplar, en yeni gün üstte; gün içinde en yeni işlem üstte. [{ gun, islemler, not }]
function gnAkis(islemler, gunNotlari = {}, { bas, bit } = {}) {
  const m = new Map();
  for (const i of islemler) {
    const g = gnGun(i.girisZamani);
    if (!m.has(g)) m.set(g, []);
    m.get(g).push(i);
  }
  for (const [g, n] of Object.entries(gunNotlari)) {
    if (!n?.metin?.trim() || (bas && g < bas) || (bit && g > bit)) continue;
    if (!m.has(g)) m.set(g, []);
  }
  return [...m].sort((a, b) => b[0].localeCompare(a[0]))
    .map(([gun, l]) => ({ gun, islemler: [...l].sort(gnGirisSirasi).reverse(), not: gunNotlari[gun]?.metin?.trim() ? gunNotlari[gun] : null }));
}

// Son kullanılan pariteler (en son girilen işlem önce), en çok `adet`.
function gnSonPariteler(islemler, adet = 6) {
  const sirali = [...islemler].sort((a, b) => b.olusturma - a.olusturma);
  return [...new Set(sirali.map((i) => i.parite))].slice(0, adet);
}

// ─── Birleştirme (içe aktarma) ───────────────────────────────────────────────
// Aynı kimlikli kayıtta daha yeni güncellenen kalır (eşitse mevcut). Gün notu ve hafta değerlendirmesi de öyle.
// Dönüş: { veri, ozet: { yeni, guncellenen, korunan, notYeni, notGuncellenen, haftaYeni, haftaGuncellenen } }
function gnBirlestir(mevcut, gelen) {
  const ozet = { yeni: 0, guncellenen: 0, korunan: 0, notYeni: 0, notGuncellenen: 0, haftaYeni: 0, haftaGuncellenen: 0 };
  const islemler = new Map(mevcut.islemler.map((i) => [i.id, i]));
  for (const i of gelen.islemler) {
    const m = islemler.get(i.id);
    if (!m) { islemler.set(i.id, i); ozet.yeni++; }
    else if (i.guncelleme > m.guncelleme) { islemler.set(i.id, i); ozet.guncellenen++; }
    else ozet.korunan++;
  }
  const sozluk = (a, b, yeniAd, gunAd) => {
    const s = { ...a };
    for (const [k, v] of Object.entries(b)) {
      if (!s[k]) { s[k] = v; ozet[yeniAd]++; } else if (v.guncelleme > s[k].guncelleme) { s[k] = v; ozet[gunAd]++; }
    }
    return s;
  };
  return {
    veri: {
      surum: GN_SURUM,
      islemler: [...islemler.values()],
      gunNotlari: sozluk(mevcut.gunNotlari, gelen.gunNotlari, "notYeni", "notGuncellenen"),
      haftalar: sozluk(mevcut.haftalar, gelen.haftalar, "haftaYeni", "haftaGuncellenen"),
      etiketler: [...new Set([...mevcut.etiketler, ...gelen.etiketler])],
    },
    ozet,
  };
}

// Yedek dosyasının içeriğini doğrular. { veri, ayar, resimler, bozuk, tarih } ya da Error fırlatır.
function gnYedekCoz(nesne) {
  if (nesne && Array.isArray(nesne.stratejiler) && Array.isArray(nesne.islemler) && nesne.uygulama == null) {
    throw new Error("Bu dosya Defter'in yedeği. Defter sayfasındaki İçe aktar ile yükle.");
  }
  if (!nesne || typeof nesne !== "object" || nesne.uygulama !== "gunluk") {
    throw new Error("Bu dosya bir günlük yedeği değil.");
  }
  if (!(nesne.surum >= 1)) throw new Error("Yedeğin sürümü okunamadı.");
  if (nesne.surum > GN_SURUM) throw new Error("Bu yedek daha yeni bir sürümle alınmış; önce uygulamayı güncelle.");
  const { veri, bozuk } = gnVeriDuzelt(nesne.veri);
  const resimler = (Array.isArray(nesne.resimler) ? nesne.resimler : []).filter((r) =>
    r && typeof r.id === "string" && typeof r.veri === "string" && /^data:image\/[a-z+.-]+;base64,/i.test(r.veri));
  const ayar = nesne.ayar && typeof nesne.ayar === "object" ? nesne.ayar : {};
  return { veri, ayar, resimler, bozuk, tarih: typeof nesne.tarih === "string" ? nesne.tarih : "" };
}

// ─── CSV ─────────────────────────────────────────────────────────────────────
// Türkçe Excel'in doğrudan açtığı biçim: ayırıcı noktalı virgül, ondalık virgül, UTF-8 (BOM'u çağıran ekler).
// Yazı alanı =, +, -, @ ile başlıyorsa önüne ' konur (tablo programı formül sanmasın).
function gnCsvSayi(x, ondalik = 8) {
  if (gnSayi(x) == null) return "";
  return String(Number(x.toFixed(ondalik))).replace(".", ",");
}
function gnCsvHucre(v) {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function gnCsv(islemler, stratejiAdi = (i) => i.stratejiAd || "") {
  const basliklar = ["Giriş zamanı", "Parite", "Yön", "Hesap", "Strateji", "Zaman dilimi", "Giriş", "Stop", "Hedef",
    "Çıkış", "Çıkış zamanı", "Miktar", "Risk tutarı", "Risk %", "Maliyet", "Planlanan R:R", "Brüt R", "Net R",
    "Kâr/zarar", "Süre (dk)", "Plana uyum", "Giriş kalitesi", "Duygu", "Hatalar", "Plan: neden", "Plan: geçersizlik", "Ders"];
  const satirlar = [...islemler].sort(gnGirisSirasi).map((i) => {
    const h = gnIslemHesapla(i);
    const yazi = (v) => gnCsvHucre(v);
    return [
      yazi(i.girisZamani.replace("T", " ")), yazi(i.parite), i.yon === "long" ? "Long" : "Short", yazi(GN_HESAP_ADI[i.hesap] || ""),
      yazi(stratejiAdi(i)), yazi(i.zd), gnCsvSayi(i.giris), gnCsvSayi(i.stop), gnCsvSayi(i.hedef), gnCsvSayi(i.cikis),
      yazi((i.cikisZamani || "").replace("T", " ")), gnCsvSayi(i.miktar), gnCsvSayi(h.riskTutar, 2), gnCsvSayi(h.riskYuzde, 3),
      gnCsvSayi(h.maliyet, 2), gnCsvSayi(h.planRR, 2), gnCsvSayi(h.brutR, 3), gnCsvSayi(h.netR, 3), gnCsvSayi(h.pnl, 2),
      h.sure ?? "", yazi(GN_UYUM_ADI[i.planaUyum] || ""), i.girisKalite ?? "", yazi(GN_DUYGU_ADI[i.duygu] || ""),
      yazi((i.hatalar || []).join(", ")), yazi(i.planNeden), yazi(i.planGecersizlik), yazi(i.ders),
    ].join(";");
  });
  return [basliklar.join(";"), ...satirlar].join("\r\n") + "\r\n";
}

// Sayfada modül kaydı varsa (tarayıcıda) hazır de; tarayıcısız testte modulHazir yoktur.
if (typeof modulHazir === "function") modulHazir("gunluk-hesap");
