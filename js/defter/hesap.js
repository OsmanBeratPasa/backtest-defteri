"use strict";

// Defter: saf hesaplar. DOM'a ve tarayıcı deposuna dokunmaz; ortak.js'teki hesapla() ile sayıOku()'yu kullanır.
// Takım: test/takimlar/defter-hesap.test.js (tarayıcısız, t.betik).
//
// Kayıt biçimi (backtest-defteri-v1 → islemler[]; replay de aynısını yazar, DEĞİŞMEZ):
//   { id, olusturma, stratejiId, parite, zd, tarih: "YYYY-MM-DD", yon: "long"|"short",
//     giris, stop, hedef|null, cikis, link, not }
// İsteğe bağlı, geriye uyumlu alanlar (yoksa hesap onları başka yoldan bulur):
//   neden: "stop"|"hedef"|"elle"   (yoksa: replay notundan, sonra fiyattan)
//   girisT, cikisT: saniye (UTC)     (yoksa: replay'in çizim deposundaki kapanmış pozisyondan, islemId ile)
//
// Normal kayıt (dfNormal): hamın okunmuş, sayıları sınanmış kopyası + türetilmiş alanlar. Ham nesne ".ham"da
// durur; değişiklik hep hama yazılır, depoya ham yazılır (tanımadığımız alanlar kaybolmaz).

// Net R kazanç değilse ve |brüt R| bu kadar ya da küçükse işlem "başa baş" sayılır (stop girişe çekilmiş).
const DF_BASABAS = 0.1;
const DF_NEDENLER = ["stop", "hedef", "elle"];
const DF_GUNLER = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const DF_TEKRAR_HATA = "aynı kimlik ikinci kez";

// ─── Not ─────────────────────────────────────────────────────────────────────
// Replay notu: "Replay · hedef · limit emir · dolduğu mumda · stop taşındı · <kullanıcının notu>".
// Baştaki bilinen parçalar etiket, kalanı kullanıcının notudur. Birleştirince aynı metin geri gelir.
const DF_NOT_NEDEN = { "hedef": "hedef", "stop": "stop", "elle kapatıldı": "elle" };
const DF_NOT_ETIKET = ["limit emir", "kırılım emri", "dolduğu mumda", "stop taşındı"];
const DF_AYRAC = " · ";

function dfNotAyir(not) {
  const metin = typeof not === "string" ? not : "";
  const p = metin.split(DF_AYRAC);
  if (p.length < 2 || p[0] !== "Replay" || !(p[1] in DF_NOT_NEDEN)) {
    return { kaynak: null, neden: null, etiketler: [], onEk: [], kullanici: metin.trim() };
  }
  let k = 2;
  while (k < p.length && DF_NOT_ETIKET.includes(p[k])) k++;
  return { kaynak: "replay", neden: DF_NOT_NEDEN[p[1]], etiketler: p.slice(2, k), onEk: p.slice(0, k), kullanici: p.slice(k).join(DF_AYRAC) };
}
// Kullanıcının notunu değiştirir, replay etiketlerini aynen korur.
function dfNotBirlestir(eskiNot, kullanici) {
  const a = dfNotAyir(eskiNot);
  return [...a.onEk, String(kullanici ?? "").trim()].filter(Boolean).join(DF_AYRAC);
}

// ─── Okuma ve doğrulama ──────────────────────────────────────────────────────
// Sayı: sayı ya da sayı yazılmış metin (eski/elle düzenlenmiş kayıtlar için). Olmazsa NaN.
function dfSayi(v) {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim()) return sayiOku(v);
  return NaN;
}
const dfTarihGecerli = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
const dfZamanGecerli = (t) => typeof t === "number" && isFinite(t) && t > 0;

// Replay'in çizim deposundan (backtest-replay-cizimler) işlem kimliği → { girisT, cikisT }.
// girisT = giriş mumunun açılışı (girisMumu), cikisT = çıkış mumunun kapanışı. Bozuk girdide boş döner.
function dfCizimZamanlari(depo) {
  const m = new Map();
  if (!depo || typeof depo !== "object") return m;
  for (const liste of Object.values(depo)) {
    if (!Array.isArray(liste)) continue;
    for (const c of liste) {
      if (!c || (c.tur !== "long" && c.tur !== "short") || c.durum !== "kapali" || c.islemId == null) continue;
      m.set(String(c.islemId), { girisT: dfZamanGecerli(c.girisMumu) ? c.girisMumu : null, cikisT: dfZamanGecerli(c.cikisT) ? c.cikisT : null });
    }
  }
  return m;
}

// Ham kaydı sınar ve normal kayda çevirir. Geçersizse { hata } döner (sayfa çökmez, kayıt sayılır ve bildirilir).
function dfNormal(ham, zamanlar) {
  if (!ham || typeof ham !== "object" || Array.isArray(ham)) return { hata: "kayıt nesne değil" };
  if (ham.id == null || ham.id === "") return { hata: "kimlik yok" };
  if (!dfTarihGecerli(ham.tarih)) return { hata: "tarih geçersiz" };
  if (ham.yon !== "long" && ham.yon !== "short") return { hata: "yön geçersiz" };
  const giris = dfSayi(ham.giris), stop = dfSayi(ham.stop), cikis = dfSayi(ham.cikis);
  for (const [ad, v] of [["giriş", giris], ["stop", stop], ["çıkış", cikis]]) {
    if (!(v > 0) || !isFinite(v)) return { hata: `${ad} fiyatı geçersiz` };
  }
  if (giris === stop) return { hata: "giriş ile stop aynı (1R sıfır)" };
  const parite = typeof ham.parite === "string" ? ham.parite.trim().toUpperCase() : "";
  if (!parite) return { hata: "parite yok" };
  const hedefSayi = ham.hedef == null || ham.hedef === "" ? null : dfSayi(ham.hedef);
  const hedef = hedefSayi > 0 && isFinite(hedefSayi) ? hedefSayi : null;

  const id = String(ham.id);
  const not = typeof ham.not === "string" ? ham.not : "";
  const notParca = dfNotAyir(not);
  const yon = ham.yon;
  const h = hesapla({ yon, giris, stop, hedef, cikis });

  // Kapanış nedeni: kayıttaki alan > replay notu > fiyat (çıkış = stop → stop, = hedef → hedef) > elle.
  let neden, nedenKaynak;
  if (DF_NEDENLER.includes(ham.neden)) { neden = ham.neden; nedenKaynak = "kayit"; }
  else if (notParca.neden) { neden = notParca.neden; nedenKaynak = "not"; }
  else if (cikis === stop) { neden = "stop"; nedenKaynak = "fiyat"; }
  else if (hedef != null && cikis === hedef) { neden = "hedef"; nedenKaynak = "fiyat"; }
  else { neden = "elle"; nedenKaynak = "varsayim"; }

  // Zaman: kayıttaki alan > replay çizimi.
  const cz = zamanlar?.get?.(id);
  const girisT = dfZamanGecerli(ham.girisT) ? ham.girisT : cz?.girisT ?? null;
  const cikisT = dfZamanGecerli(ham.cikisT) ? ham.cikisT : cz?.cikisT ?? null;
  const sure = girisT != null && cikisT != null && cikisT >= girisT ? cikisT - girisT : null;
  const gunTarih = new Date(ham.tarih + "T00:00:00Z").getUTCDay();

  return {
    id, ham,
    tarih: ham.tarih,
    olusturma: typeof ham.olusturma === "number" && isFinite(ham.olusturma) ? ham.olusturma : 0,
    stratejiId: ham.stratejiId == null ? "" : String(ham.stratejiId),
    parite,
    zd: typeof ham.zd === "string" && ham.zd ? ham.zd : "",
    yon, giris, stop, hedef, cikis,
    link: typeof ham.link === "string" ? ham.link : "",
    not, notParca,
    kaynak: notParca.kaynak === "replay" || cz ? "replay" : "elle",
    neden, nedenKaynak,
    girisT, cikisT, sure,
    gun: (gunTarih + 6) % 7,                       // 0 = pazartesi
    saat: girisT != null ? new Date(girisT * 1000).getUTCHours() : null,
    h,
    sonuc: dfSonuc(h),
  };
}

function dfSonuc(h) {
  if (h.net > 0) return "kazanc";
  return Math.abs(h.brut) <= DF_BASABAS ? "basabas" : "kayip";
}

// Bütün defteri okur: geçerli normal kayıtlar ve okunamayanlar (sebebiyle). Aynı kimlik ikinci kez gelirse
// ikincisi okunamayan sayılır (seçme ve silme kimlikle çalışır). Ham dizi değişmez.
function dfDefterCoz(ham, zamanlar) {
  const islemler = [], bozuk = [], gorulen = new Set();
  const liste = Array.isArray(ham?.islemler) ? ham.islemler : [];
  liste.forEach((k, sira) => {
    const n = dfNormal(k, zamanlar);
    if (n.hata) { bozuk.push({ sira, hata: n.hata, ham: k }); return; }
    if (gorulen.has(n.id)) { bozuk.push({ sira, hata: DF_TEKRAR_HATA, ham: k }); return; }
    gorulen.add(n.id);
    islemler.push(n);
  });
  const stratejiler = [], sGorulen = new Set();
  for (const s of Array.isArray(ham?.stratejiler) ? ham.stratejiler : []) {
    if (!s || typeof s !== "object" || s.id == null || typeof s.ad !== "string" || sGorulen.has(String(s.id))) continue;
    sGorulen.add(String(s.id));
    stratejiler.push(s);
  }
  return { islemler, bozuk, stratejiler };
}

// ─── Sıra ────────────────────────────────────────────────────────────────────
// Kronolojik: replay tarihi, aynı gün içinde giriliş sırası (ortak.js'teki kronolojik ile aynı), sonra kimlik.
const dfKronolojik = (a, b) => (a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : a.olusturma - b.olusturma || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

// ─── Süzgeç ──────────────────────────────────────────────────────────────────
// s: { strateji, parite, zd, yon, sonuc, neden: Set (boş = hepsi), basla, bitis: "YYYY-MM-DD" | "" }
// Strateji anahtarı: var olan stratejinin kimliği, yoksa "yok" (stratejisiz ya da stratejisi silinmiş).
const DF_SUZGEC_ALANLARI = ["strateji", "parite", "zd", "yon", "sonuc", "neden"];
function dfBosSuzgec() {
  return { strateji: new Set(), parite: new Set(), zd: new Set(), yon: new Set(), sonuc: new Set(), neden: new Set(), basla: "", bitis: "" };
}
const dfStratejiAnahtari = (i, varOlan) => (i.stratejiId && varOlan.has(i.stratejiId) ? i.stratejiId : "yok");
function dfAlanDegeri(i, alan, varOlan) {
  switch (alan) {
    case "strateji": return dfStratejiAnahtari(i, varOlan);
    case "zd": return i.zd || "—";
    default: return i[alan];
  }
}
// haric: süzgece katılmayan alanlar (dizi ya da tek ad; "tarih" de olur). Süzgeç sütunundaki sayılar
// "bunu seçersem kaç işlem kalır" sorusunu böyle yanıtlar; ısı tablosu parite ve zaman dilimini hariç tutar.
const dfHaric = (h) => new Set(h == null ? [] : Array.isArray(h) ? h : [h]);
function dfUyar(i, s, varOlan, haric) {
  for (const a of DF_SUZGEC_ALANLARI) {
    if (!s[a].size || haric.has(a)) continue;
    if (!s[a].has(dfAlanDegeri(i, a, varOlan))) return false;
  }
  if (!haric.has("tarih")) {
    if (s.basla && i.tarih < s.basla) return false;
    if (s.bitis && i.tarih > s.bitis) return false;
  }
  return true;
}
function dfSuz(liste, s, varOlan, haric) {
  const h = dfHaric(haric);
  return liste.filter((i) => dfUyar(i, s, varOlan, h));
}
function dfEtkinSayisi(s) {
  return DF_SUZGEC_ALANLARI.filter((a) => s[a].size).length + (s.basla || s.bitis ? 1 : 0);
}
// Her alan için değer → o alan hariç süzülmüş işlem sayısı.
function dfSuzgecSayilari(liste, s, varOlan) {
  const say = {};
  for (const a of DF_SUZGEC_ALANLARI) {
    const m = new Map(), h = dfHaric(a);
    for (const i of liste) if (dfUyar(i, s, varOlan, h)) { const d = dfAlanDegeri(i, a, varOlan); m.set(d, (m.get(d) || 0) + 1); }
    say[a] = m;
  }
  return say;
}

// ─── İstatistik ──────────────────────────────────────────────────────────────
// Bütün oranlar NET R'ye göre (maliyet düşülmüş): kazanç = net > 0 (README: net sıfır kazanç değildir).
//   beklenti      = toplam net ÷ işlem (işlem başına R)
//   profit factor = kazançların net toplamı ÷ |kayıpların net toplamı|; kayıp yoksa ∞, ikisi de yoksa null
//   en büyük düşüş = birikimli net R'de (0'dan başlar) zirveden sonraki en derin iniş, pozitif sayı
//   en uzun kayıp serisi = art arda net R ≤ 0 (eski defterdeki tanım)
function dfOzet(liste, { sirali = false } = {}) {
  const s = sirali ? liste : [...liste].sort(dfKronolojik);
  const n = s.length;
  let kazanan = 0, basabas = 0, kazancT = 0, kayipT = 0, kayipSay = 0, netT = 0, brutT = 0;
  let seri = 0, enUzun = 0, zirve = 0, dusus = 0, dususBas = 0, dususSon = 0, zirveSira = 0;
  const egri = new Array(n + 1);
  egri[0] = 0;
  for (let k = 0; k < n; k++) {
    const h = s[k].h, net = h.net;
    netT += net; brutT += h.brut;
    if (net > 0) { kazanan++; kazancT += net; seri = 0; }
    else {
      kayipSay++; kayipT += net; seri++;
      if (seri > enUzun) enUzun = seri;
      if (s[k].sonuc === "basabas") basabas++;
    }
    egri[k + 1] = netT;
    if (netT > zirve) { zirve = netT; zirveSira = k + 1; }
    else if (zirve - netT > dusus) { dusus = zirve - netT; dususBas = zirveSira; dususSon = k + 1; }
  }
  const zararMutlak = -s.reduce((t, i) => t + (i.h.net < 0 ? i.h.net : 0), 0);
  return {
    n, kazanan, kaybeden: n - kazanan, basabas,
    kazanma: n ? kazanan / n : null,
    ortKazanc: kazanan ? kazancT / kazanan : null,
    ortKayip: kayipSay ? kayipT / kayipSay : null,
    beklenti: n ? netT / n : null,
    netToplam: netT, brutToplam: brutT,
    pf: !n ? null : zararMutlak > 0 ? kazancT / zararMutlak : kazancT > 0 ? Infinity : null,
    dusus, dususBas, dususSon,
    enUzunKayip: enUzun,
    egri,
    azOrnek: n > 0 && n < ORNEKLEM_ESIGI,
  };
}

// Eğrinin her noktasında o ana kadarki zirve (düşüş bölgesini boyamak için).
function dfZirveler(egri) {
  const z = new Array(egri.length);
  let m = 0;
  for (let k = 0; k < egri.length; k++) { m = Math.max(m, egri[k]); z[k] = m; }
  return z;
}

// Gruplar: anahtar → { n, kazanma, beklenti, net } (ısı tablosu ve çubuklar için; eğri yok).
function dfGrupla(liste, anahtarF) {
  const m = new Map();
  for (const i of liste) {
    const a = anahtarF(i);
    if (a == null) continue;
    let g = m.get(a);
    if (!g) m.set(a, (g = { n: 0, kazanan: 0, net: 0 }));
    g.n++; g.net += i.h.net; if (i.h.net > 0) g.kazanan++;
  }
  for (const g of m.values()) { g.kazanma = g.kazanan / g.n; g.beklenti = g.net / g.n; }
  return m;
}

// R dağılımı. Kutu genişliği aralığa göre (0,25R / 0,5R / 1R); uçtaki aykırı değerler son kutulara toplanır
// (en çok 48 kutu). Döner: { bas, genislik, sayilar, kesikAlt, kesikUst }.
function dfHistogram(netler) {
  if (!netler.length) return { bas: 0, genislik: 0.5, sayilar: [], kesikAlt: false, kesikUst: false };
  const sirali = [...netler].sort((a, b) => a - b);
  const yuzdelik = (p) => sirali[Math.min(sirali.length - 1, Math.max(0, Math.round(p * (sirali.length - 1))))];
  let alt = sirali[0], ust = sirali[sirali.length - 1];
  const aralik = ust - alt;
  const genislik = aralik <= 4 ? 0.25 : aralik <= 12 ? 0.5 : 1;
  // Aykırı değer: %1–%99 dışını uç kutulara topla, ama yalnızca kutu sayısı taşıyorsa.
  if ((ust - alt) / genislik > 48) { alt = yuzdelik(0.01); ust = yuzdelik(0.99); }
  const bas = Math.floor(alt / genislik) * genislik;
  const adet = Math.max(1, Math.min(48, Math.floor((ust - bas) / genislik) + 1));
  const sayilar = new Array(adet).fill(0);
  let kesikAlt = false, kesikUst = false;
  for (const r of netler) {
    let k = Math.floor((r - bas) / genislik + 1e-9);
    if (k < 0) { k = 0; kesikAlt = true; }
    if (k >= adet) { k = adet - 1; kesikUst = true; }
    sayilar[k]++;
  }
  return { bas, genislik, sayilar, kesikAlt, kesikUst };
}

// ─── Biçim ───────────────────────────────────────────────────────────────────
const DF_ONDALIK1 = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });
const DF_ONDALIK2 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function dfSureYaz(sn) {
  if (sn == null || !isFinite(sn)) return "—";
  const dk = sn / 60;
  if (dk < 60) return `${Math.round(dk)} dk`;
  const sa = dk / 60;
  if (sa < 48) return `${DF_ONDALIK1.format(sa)} sa`;
  return `${DF_ONDALIK1.format(sa / 24)} gün`;
}
function dfPfYaz(pf) {
  if (pf == null) return "—";
  if (pf === Infinity) return "∞";
  return DF_ONDALIK2.format(pf);
}
const dfTarihYaz = (t) => (dfTarihGecerli(t) ? `${t.slice(8, 10)}.${t.slice(5, 7)}.${t.slice(0, 4)}` : "—");
function dfZamanYaz(sn) {
  if (sn == null) return "—";
  const d = new Date(sn * 1000), iki = (x) => String(x).padStart(2, "0");
  return `${iki(d.getUTCDate())}.${iki(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${iki(d.getUTCHours())}:${iki(d.getUTCMinutes())}`;
}
// Kâr/zarar sınıfı (yalnızca kâr/zarar renklendirir; ±0,004 sıfır sayılır, fmtR ile aynı).
const dfRSinif = (r) => (r == null || !isFinite(r) ? "" : r > 0.004 ? "kar" : r < -0.004 ? "zarar" : "");
