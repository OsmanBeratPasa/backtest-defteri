"use strict";

// Defter'in saf hesapları (tarayıcısız): doğrulama ve eski biçimli kayıt, not ayrıştırma, kapanış nedeni, zaman,
// istatistik (beklenti, profit factor, düşüş, seri; elle hesaplanmış örnek + kaba kuvvetle rastgele defter),
// süzgeç birleşimleri (kaba kuvvet süzgeçle), yüzlü sayılar, içe/dışa aktarma gidiş-dönüş, CSV, bozuk veri.
const { ornekDefter, tohumlu } = require("./defter-ornek");

module.exports = async (t) => {
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/defter/veri.js", "js/defter/hesap.js", "js/defter/aktar.js");
  const c = (f, ...a) => b.calistir(f, ...a);
  // Giriş 100, stop 90 (long): 1R = 10, maliyet = %1 × 100 ÷ 10 = 0,1R. Brüt b için çıkış = 100 + 10b.
  const I = (o) => ({ id: o.id, olusturma: 0, stratejiId: "", parite: "BTCUSDT", zd: "4h", tarih: "2024-01-01", yon: "long", giris: 100, stop: 90, hedef: null, cikis: 100, link: "", not: "", ...o });
  const brutle = (id, brut, ek = {}) => I({ id, cikis: 100 + 10 * brut, ...ek });

  // ─── Elle hesaplanmış örnek ────────────────────────────────────────────────
  // Brüt: 2, −1, −1, 2,5, 0, −1, 3 → net (−0,1): 1,9, −1,1, −1,1, 2,4, −0,1, −1,1, 2,9.
  const ornek = [2, -1, -1, 2.5, 0, -1, 3].map((r, k) => brutle(`e${k}`, r, { tarih: `2024-01-0${k + 1}` }));
  const o = c((liste) => {
    const n = dfDefterCoz({ islemler: liste, stratejiler: [] }, null).islemler;
    const z = dfOzet(n);
    return { ...z, pf: z.pf, egri: z.egri.map((v) => Math.round(v * 1e9) / 1e9) };
  }, ornek);
  t.esit([o.n, o.kazanan, o.kaybeden, o.basabas, o.enUzunKayip], [7, 3, 4, 1, 2], "örnek: sayılar, başa baş (brüt 0), en uzun kayıp serisi 2");
  t.yakin(o.kazanma, 3 / 7, 1e-12, "örnek: kazanma oranı 3/7");
  t.yakin(o.netToplam, 3.8, 1e-9, "örnek: net toplam 3,8R");
  t.yakin(o.brutToplam, 4.5, 1e-9, "örnek: brüt toplam 4,5R");
  t.yakin(o.beklenti, 3.8 / 7, 1e-9, "örnek: beklenti = net ÷ işlem");
  t.yakin(o.ortKazanc, 7.2 / 3, 1e-9, "örnek: ortalama kazanç");
  t.yakin(o.ortKayip, -3.4 / 4, 1e-9, "örnek: ortalama kayıp (net ≤ 0 olanlar)");
  t.yakin(o.pf, 7.2 / 3.4, 1e-9, "örnek: profit factor = kazançlar ÷ |kayıplar|");
  t.yakin(o.beklenti, o.kazanma * o.ortKazanc + (1 - o.kazanma) * o.ortKayip, 1e-9, "örnek: beklenti = p·ortKazanç + (1−p)·ortKayıp");
  t.esit(o.egri, [0, 1.9, 0.8, -0.3, 2.1, 2, 0.9, 3.8], "örnek: sermaye eğrisi");
  t.yakin(o.dusus, 2.2, 1e-9, "örnek: en büyük düşüş 1,9 → −0,3 = 2,2R");
  t.esit([o.dususBas, o.dususSon], [1, 3], "örnek: düşüşün zirvesi ve dibi (eğri sırası)");

  // Sıra: tarih, aynı günde oluşturma. Karışık verilen liste aynı sonucu verir.
  const karisik = [ornek[3], ornek[0], ornek[6], ornek[1], ornek[5], ornek[2], ornek[4]];
  t.esit(c((l) => dfOzet(dfDefterCoz({ islemler: l }, null).islemler).egri.map((v) => Math.round(v * 1e9) / 1e9), karisik), o.egri, "karışık sıradaki liste kronolojik sıralanır");
  t.esit(c(() => {
    const l = dfDefterCoz({ islemler: [
      { id: "b", olusturma: 5, parite: "X", tarih: "2024-01-02", yon: "long", giris: 100, stop: 90, cikis: 120 },
      { id: "a", olusturma: 9, parite: "X", tarih: "2024-01-02", yon: "long", giris: 100, stop: 90, cikis: 80 },
      { id: "c", olusturma: 1, parite: "X", tarih: "2024-01-03", yon: "long", giris: 100, stop: 90, cikis: 80 }] }, null).islemler;
    return l.sort(dfKronolojik).map((i) => i.id);
  }), ["b", "a", "c"], "aynı günde oluşturma sırası, sonra tarih");

  // Uç durumlar.
  t.esit(c(() => { const z = dfOzet([]); return [z.n, z.kazanma, z.beklenti, z.pf, z.dusus, z.enUzunKayip, z.azOrnek]; }), [0, null, null, null, 0, 0, false], "boş liste: oranlar yok");
  t.esit(c((l) => { const z = dfOzet(dfDefterCoz({ islemler: l }, null).islemler); return [z.pf === Infinity, z.dusus, z.enUzunKayip, z.ortKayip]; }, [brutle("w1", 2), brutle("w2", 1)]), [true, 0, 0, null], "hiç kayıp yok: profit factor ∞, düşüş 0");
  t.esit(c((l) => { const z = dfOzet(dfDefterCoz({ islemler: l }, null).islemler); return [z.pf, z.enUzunKayip, z.kazanma, Math.round(z.dusus * 1e9) / 1e9]; }, [brutle("l1", -1), brutle("l2", -1), brutle("l3", -2)]), [0, 3, 0, 4.3], "hepsi kayıp: profit factor 0, seri 3, düşüş 4,3R");
  t.esit(c((l) => dfOzet(dfDefterCoz({ islemler: l }, null).islemler).azOrnek, Array.from({ length: 29 }, (_, k) => brutle("a" + k, 1))), true, "29 işlem: az örnek");
  t.esit(c((l) => dfOzet(dfDefterCoz({ islemler: l }, null).islemler).azOrnek, Array.from({ length: 30 }, (_, k) => brutle("a" + k, 1))), false, "30 işlem: az örnek değil");
  // Sonuç sınıfı: kazanç = net > 0; başa baş = net ≤ 0 ve |brüt| ≤ 0,1; kalan kayıp.
  t.esit(c((l) => dfDefterCoz({ islemler: l }, null).islemler.map((i) => i.sonuc), [brutle("s1", 0.11), brutle("s2", 0.1), brutle("s3", -0.1), brutle("s4", -0.11), brutle("s5", 0.05), brutle("s6", 0.3)]),
    ["kazanc", "basabas", "basabas", "kayip", "basabas", "kazanc"], "sonuç sınıfları (maliyet 0,1R)");

  // ─── Kaba kuvvet: rastgele 600 işlemlik defter ─────────────────────────────
  const r = tohumlu(11);
  const rastgele = Array.from({ length: 600 }, (_, k) => {
    const giris = 50 + r() * 100, risk = giris * (0.003 + r() * 0.05), yon = r() < 0.5 ? "long" : "short", kat = yon === "long" ? 1 : -1;
    const brut = r() < 0.1 ? 0 : (r() - 0.55) * 6;
    return { id: "r" + k, olusturma: Math.floor(r() * 1e6), stratejiId: "", parite: "X", zd: "1h", tarih: `2024-0${1 + Math.floor(r() * 9)}-1${Math.floor(r() * 9)}`, yon,
             giris, stop: giris - kat * risk, hedef: null, cikis: giris + kat * risk * brut, link: "", not: "" };
  });
  const kaba = (liste) => {
    const s = [...liste].sort((a, b) => a.tarih.localeCompare(b.tarih) || a.olusturma - b.olusturma || (a.id < b.id ? -1 : 1));
    const net = s.map((i) => { const risk = Math.abs(i.giris - i.stop), k = i.yon === "long" ? 1 : -1; return (k * (i.cikis - i.giris)) / risk - (0.01 * i.giris) / risk; });
    const egri = [0]; net.forEach((x) => egri.push(egri.at(-1) + x));
    let dusus = 0;
    for (let a = 0; a < egri.length; a++) for (let z = a + 1; z < egri.length; z++) dusus = Math.max(dusus, egri[a] - egri[z]);
    let seri = 0, enUzun = 0;
    for (const x of net) { seri = x <= 0 ? seri + 1 : 0; enUzun = Math.max(enUzun, seri); }
    const kaz = net.filter((x) => x > 0), kay = net.filter((x) => x < 0);
    return { n: net.length, kazanma: kaz.length / net.length, beklenti: net.reduce((a, x) => a + x, 0) / net.length,
             pf: kaz.reduce((a, x) => a + x, 0) / -kay.reduce((a, x) => a + x, 0), dusus, enUzun, son: egri.at(-1) };
  };
  const beklenen = kaba(rastgele);
  const gelen = c((l) => { const z = dfOzet(dfDefterCoz({ islemler: l }, null).islemler); return { n: z.n, kazanma: z.kazanma, beklenti: z.beklenti, pf: z.pf, dusus: z.dusus, enUzun: z.enUzunKayip, son: z.egri.at(-1) }; }, rastgele);
  for (const a of ["kazanma", "beklenti", "pf", "dusus", "son"]) t.yakin(gelen[a], beklenen[a], 1e-9, `600 rastgele işlem: ${a} kaba kuvvetle aynı`);
  t.esit([gelen.n, gelen.enUzun], [beklenen.n, beklenen.enUzun], "600 rastgele işlem: sayı ve en uzun kayıp serisi kaba kuvvetle aynı");
  // Net R ortak.js'teki hesapla() ile aynı.
  t.dogru(c((l) => l.every((k) => { const n = dfNormal(k, null); return n.h.net === hesapla(k).net && n.h.brut === hesapla(k).brut; }), rastgele), "normal kaydın R'si hesapla() ile birebir");

  // ─── Süzgeç birleşimleri ───────────────────────────────────────────────────
  const { defter, cizimler } = ornekDefter(240, 3);
  // Bir işlemin stratejisi silinmiş olsun: "Stratejisiz" (yok) süzgecine girmeli (eski defterin kuralı).
  defter.islemler[5].stratejiId = "silinmis-strateji";
  const ham = c((d, cz) => {
    const x = dfDefterCoz(d, dfCizimZamanlari(cz));
    return x.islemler.map((i) => ({ id: i.id, s: i.stratejiId, parite: i.parite, zd: i.zd, yon: i.yon, sonuc: i.sonuc, neden: i.neden, tarih: i.tarih }));
  }, defter, cizimler);
  t.esit(ham.length, 240, "örnek defterin hepsi geçerli");
  const varOlan = new Set(defter.stratejiler.map((s) => s.id));
  const alanlar = { strateji: ["s-spring", "s-kirilim", "s-vwap", "s-eski", "yok"], parite: ["BTCUSDT", "ETHUSDT", "SOLUSDT"], zd: ["15m", "1h", "4h", "1D"], yon: ["long", "short"],
    sonuc: ["kazanc", "kayip", "basabas"], neden: ["stop", "hedef", "elle"] };
  const kabaSuz = (s) => ham.filter((i) => {
    const deger = { strateji: i.s && varOlan.has(i.s) ? i.s : "yok", parite: i.parite, zd: i.zd, yon: i.yon, sonuc: i.sonuc, neden: i.neden };
    for (const a of Object.keys(alanlar)) if (s[a].length && !s[a].includes(deger[a])) return false;
    return (!s.basla || i.tarih >= s.basla) && (!s.bitis || i.tarih <= s.bitis);
  }).map((i) => i.id);
  const rs = tohumlu(5);
  let uyan = 0, toplamKontrol = 0;
  const boylar = new Set();
  for (let k = 0; k < 150; k++) {
    const s = {};
    for (const [a, d] of Object.entries(alanlar)) s[a] = rs() < 0.45 ? d.filter(() => rs() < 0.5) : [];
    s.basla = rs() < 0.3 ? "2023-06-01" : ""; s.bitis = rs() < 0.3 ? "2024-03-31" : "";
    const g = c((d, cz, s) => {
      const x = dfDefterCoz(d, dfCizimZamanlari(cz)), suz = dfBosSuzgec();
      for (const a of DF_SUZGEC_ALANLARI) suz[a] = new Set(s[a]);
      suz.basla = s.basla; suz.bitis = s.bitis;
      const vo = new Set(x.stratejiler.map((y) => String(y.id)));
      const sonuc = dfSuz(x.islemler, suz, vo).map((i) => i.id);
      // Yüzlü sayılar: alan a'da d değeri seçilseydi kaç işlem kalırdı?
      const say = dfSuzgecSayilari(x.islemler, suz, vo), yuz = {};
      for (const a of DF_SUZGEC_ALANLARI) for (const [deger, n] of say[a]) {
        const s2 = { ...suz, [a]: new Set([deger]) };
        yuz[`${a}=${deger}`] = [n, dfSuz(x.islemler, s2, vo).length];
      }
      return { sonuc, yuz, etkin: dfEtkinSayisi(suz) };
    }, defter, cizimler, s);
    const bek = kabaSuz(s).sort(), gel = [...g.sonuc].sort();
    boylar.add(bek.length);
    if (JSON.stringify(bek) === JSON.stringify(gel)) uyan++;
    else t.esit(gel, bek, `süzgeç ${JSON.stringify(s)}`);
    toplamKontrol++;
    for (const [ad, [n, m]] of Object.entries(g.yuz)) if (n !== m) t.esit(n, m, `süzgeç sütunundaki sayı (${ad})`);
    const etkinBek = Object.keys(alanlar).filter((a) => s[a].length).length + (s.basla || s.bitis ? 1 : 0);
    if (g.etkin !== etkinBek) t.esit(g.etkin, etkinBek, "etkin süzgeç sayısı");
  }
  t.dogru(boylar.size > 20 && Math.min(...boylar) === 0 && Math.max(...boylar) === 240, `rastgele süzgeçler çeşitli sonuç veriyor (${boylar.size} farklı boy)`);
  t.esit(uyan, toplamKontrol, "150 rastgele süzgeç birleşimi kaba kuvvet süzgeçle aynı (yüzlü sayılar ve etkin sayısı dahil)");
  t.dogru(kabaSuz({ strateji: ["yok"], parite: [], zd: [], yon: [], sonuc: [], neden: [], basla: "", bitis: "" }).includes(defter.islemler[5].id), "stratejisi silinmiş işlem Stratejisiz sayılır");
  // Hariç tutma (ısı tablosu parite ve zaman dilimini uygulamaz).
  t.esit(c((d) => {
    const x = dfDefterCoz(d, null), s = dfBosSuzgec();
    s.parite = new Set(["BTCUSDT"]); s.zd = new Set(["4h"]); s.yon = new Set(["long"]);
    const vo = new Set(x.stratejiler.map((y) => y.id));
    return [dfSuz(x.islemler, s, vo, ["parite", "zd"]).length, x.islemler.filter((i) => i.yon === "long").length];
  }, defter), (() => { const n = ham.filter((i) => i.yon === "long").length; return [n, n]; })(), "parite ve zaman dilimi hariç tutulunca yalnızca yön süzer");

  // ─── Not ve kapanış nedeni ─────────────────────────────────────────────────
  const notlar = [
    ["Replay · hedef", { kaynak: "replay", neden: "hedef", etiketler: [], kullanici: "" }],
    ["Replay · stop · limit emir · dolduğu mumda", { kaynak: "replay", neden: "stop", etiketler: ["limit emir", "dolduğu mumda"], kullanici: "" }],
    ["Replay · elle kapatıldı · stop taşındı · eski not", { kaynak: "replay", neden: "elle", etiketler: ["stop taşındı"], kullanici: "eski not" }],
    ["Replay · stop · kırılım emri · not · içinde ayraç", { kaynak: "replay", neden: "stop", etiketler: ["kırılım emri"], kullanici: "not · içinde ayraç" }],
    ["Faz B kısaydı", { kaynak: null, neden: null, etiketler: [], kullanici: "Faz B kısaydı" }],
    ["Replay sonrası düşündüm", { kaynak: null, neden: null, etiketler: [], kullanici: "Replay sonrası düşündüm" }],
    ["", { kaynak: null, neden: null, etiketler: [], kullanici: "" }],
  ];
  for (const [not, bek] of notlar) {
    const g = c((n) => { const a = dfNotAyir(n); return { kaynak: a.kaynak, neden: a.neden, etiketler: a.etiketler, kullanici: a.kullanici }; }, not);
    t.esit(g, bek, `not ayrıştırma: "${not}"`);
    t.esit(c((n) => dfNotBirlestir(n, dfNotAyir(n).kullanici), not), not, `not gidiş-dönüş aynı metin: "${not}"`);
  }
  t.esit(c(() => dfNotBirlestir("Replay · stop · stop taşındı · eski", "yeni not")), "Replay · stop · stop taşındı · yeni not", "kullanıcı notu değişir, replay etiketleri kalır");
  t.esit(c(() => dfNotBirlestir("Replay · hedef · eski", "  ")), "Replay · hedef", "not silinince etiketler kalır");
  t.esit(c(() => dfNotBirlestir("eski elle not", "yeni")), "yeni", "elle girilmiş işlemde not olduğu gibi değişir");
  const neden = (o) => c((k) => { const n = dfNormal(k, null); return [n.neden, n.nedenKaynak]; }, I({ id: "n", ...o }));
  t.esit(await neden({ cikis: 120, hedef: 120, not: "Replay · stop", neden: "elle" }), ["elle", "kayit"], "neden: kayıttaki alan önce gelir");
  t.esit(await neden({ cikis: 120, hedef: 120, not: "Replay · stop · stop taşındı" }), ["stop", "not"], "neden: sonra replay notu (taşınmış stop, çıkış hedefte değil)");
  t.esit(await neden({ cikis: 90 }), ["stop", "fiyat"], "neden: çıkış = stop → stop");
  t.esit(await neden({ cikis: 120, hedef: 120 }), ["hedef", "fiyat"], "neden: çıkış = hedef → hedef");
  t.esit(await neden({ cikis: 104, hedef: 120 }), ["elle", "varsayim"], "neden: ikisi de değil → elle");
  t.esit(await neden({ cikis: 120, hedef: 120, neden: "bilinmeyen" }), ["hedef", "fiyat"], "neden: geçersiz alan yok sayılır");

  // ─── Zaman: çizim deposundan ve kayıttan ───────────────────────────────────
  const CZ = { BTCUSDT: [
    { id: "c1", tur: "long", durum: "kapali", islemId: "z1", girisMumu: 1704110400, cikisT: 1704139200, n: [] },
    { id: "c2", tur: "short", durum: "acik", islemId: "z2", girisMumu: 1704110400, n: [] },
    { id: "c3", tur: "kutu", durum: "kapali", islemId: "z3", girisMumu: 1704110400, cikisT: 1704139200, n: [] },
    null, { id: "c4", tur: "long", durum: "kapali", islemId: "z4", girisMumu: "bozuk", cikisT: Infinity }] , ETHUSDT: "bozuk" };
  const zaman = (k, cz = CZ) => c((k, cz) => { const n = dfNormal(k, dfCizimZamanlari(cz)); return [n.girisT, n.cikisT, n.sure, n.saat, n.gun, n.kaynak]; }, k, cz);
  t.esit(await zaman(I({ id: "z1", tarih: "2024-01-01" })), [1704110400, 1704139200, 28800, 12, 0, "replay"], "zaman: kapanmış pozisyon çiziminden (giriş 12:00 UTC, 8 saat, pazartesi)");
  t.esit(await zaman(I({ id: "z2" })), [null, null, null, null, 0, "elle"], "zaman: açık pozisyon sayılmaz");
  t.esit(await zaman(I({ id: "z3" })), [null, null, null, null, 0, "elle"], "zaman: pozisyon olmayan çizim sayılmaz");
  t.esit(await zaman(I({ id: "z4" })), [null, null, null, null, 0, "replay"], "zaman: bozuk zaman alanı okunmaz");
  t.esit(await zaman(I({ id: "z1", girisT: 1704114000, cikisT: 1704117600 })), [1704114000, 1704117600, 3600, 13, 0, "replay"], "zaman: kayıttaki alan çizimden önce gelir");
  t.esit(await zaman(I({ id: "z9", girisT: 1704117600, cikisT: 1704114000 })), [1704117600, 1704114000, null, 14, 0, "elle"], "zaman: çıkış girişten önceyse süre yok");
  t.esit(await zaman(I({ id: "z1" }), "bozuk"), [null, null, null, null, 0, "elle"], "zaman: çizim deposu bozuksa yok sayılır");
  t.esit(c(() => [0, 7 * 86400, 86400 * 6].map((d) => dfNormal({ id: "g", parite: "X", tarih: new Date((1704067200 + d) * 1000).toISOString().slice(0, 10), yon: "long", giris: 2, stop: 1, cikis: 3 }, null).gun)), [0, 0, 6], "haftanın günü: 01.01.2024 pazartesi, 07.01.2024 pazar");

  // ─── Doğrulama, bozuk ve eski biçimli kayıt ────────────────────────────────
  const bozukListe = [
    null, 5, "metin", [], {},
    I({ id: "" }), I({ id: "t1", tarih: "2024-13-45" }), I({ id: "t2", tarih: "01.01.2024" }), I({ id: "t3", yon: "LONG" }),
    I({ id: "t4", giris: "abc" }), I({ id: "t5", stop: 0 }), I({ id: "t6", cikis: null }), I({ id: "t7", stop: 100 }), I({ id: "t8", parite: "" }),
    I({ id: "t9", giris: Infinity }),
    I({ id: "iyi1" }), I({ id: "iyi1", cikis: 500 }),
    I({ id: "iyi2", giris: "67.250,5", stop: "66100", cikis: 67250.5, hedef: "yok" }),
    I({ id: 42 }),
  ];
  const coz = c((l) => {
    const x = dfDefterCoz({ islemler: l, stratejiler: [{ id: "s1", ad: "A" }, null, { id: "s1", ad: "tekrar" }, { ad: "kimliksiz" }, { id: "s2" }] }, null);
    return { gecerli: x.islemler.map((i) => [i.id, i.giris, i.stop, i.hedef]), bozuk: x.bozuk.map((b) => [b.sira, b.hata]), stratejiler: x.stratejiler.map((s) => s.id) };
  }, bozukListe);
  t.esit(coz.gecerli, [["iyi1", 100, 90, null], ["iyi2", 67250.5, 66100, null], ["42", 100, 90, null]], "geçerli kayıtlar: sayı yazılmış metin okunur, geçersiz hedef yok sayılır, sayı kimlik metne çevrilir");
  t.esit(coz.bozuk.map((b) => b[1]), ["kayıt nesne değil", "kayıt nesne değil", "kayıt nesne değil", "kayıt nesne değil", "kimlik yok", "kimlik yok", "tarih geçersiz", "tarih geçersiz", "yön geçersiz",
    "giriş fiyatı geçersiz", "stop fiyatı geçersiz", "çıkış fiyatı geçersiz", "giriş ile stop aynı (1R sıfır)", "parite yok", "giriş fiyatı geçersiz", "aynı kimlik ikinci kez"], "bozuk kayıtların sebebi");
  t.esit(coz.bozuk.map((b) => b[0]), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16], "bozuk kayıtların sırası");
  t.esit(coz.stratejiler, ["s1"], "geçersiz ve tekrar eden stratejiler ayıklanır");
  t.esit(c(() => [dfDefterCoz(null, null).islemler.length, dfDefterCoz({ islemler: "x" }, null).islemler.length]), [0, 0], "defter yoksa ya da dizi değilse boş");

  // Eski biçimli kayıtlar: replay'den önceki defter (zd, link, olusturma, hedef, not, stratejiId yok) ve eski-depo takımındaki kayıt.
  const ESKI = { id: "e1", parite: "btcusdt", tarih: "2023-05-04", yon: "short", giris: 30000, stop: 30600, cikis: 28800 };
  const REPLAY_ESKI = { id: "eski1", olusturma: 1704000000000, stratejiId: "s1", parite: "BTCUSDT", zd: "4h", tarih: "2024-01-05", yon: "long", giris: 43800, stop: 43200, hedef: 45000, cikis: 45000, link: "", not: "Replay · hedef" };
  const e = c((k) => { const n = dfNormal(k, null); return [n.parite, n.zd, n.olusturma, n.stratejiId, n.hedef, n.link, n.not, n.neden, n.kaynak, Math.round(n.h.brut * 1e9) / 1e9]; }, ESKI);
  t.esit(e, ["BTCUSDT", "", 0, "", null, "", "", "elle", "elle", 2], "eski biçimli kayıt okunur: eksik alanlar boş, brüt +2R");
  const er = c((k) => { const n = dfNormal(k, null); return [n.neden, n.nedenKaynak, n.kaynak, n.h.net]; }, REPLAY_ESKI);
  t.esit([er[0], er[1], er[2]], ["hedef", "not", "replay"], "eski-depo'daki replay kaydı: neden ve kaynak nottan");
  t.yakin(er[3], 2 - (0.01 * 43800) / 600, 1e-12, "eski-depo'daki replay kaydının net R'si");
  t.esit(c((k) => { const n = dfNormal(k, null); return n.ham === k && !("neden" in k) && !("girisT" in k); }, REPLAY_ESKI), true, "normal kayıt hamı değiştirmez, ona işaret eder");

  // Depo okuma: bos / tamam / bozuk; tek dizi eksikse tamamlanır.
  const depo = (metin) => c((m) => {
    if (m == null) localStorage.removeItem(DEPO_ANAHTARI); else localStorage.setItem(DEPO_ANAHTARI, m);
    const d = dfDepoOku();
    return [d.durum, d.ham.islemler.length, d.ham.stratejiler.length, d.metin === m];
  }, metin);
  t.esit(await depo(null), ["bos", 0, 0, true], "depo: anahtar yok → boş");
  t.esit(await depo(JSON.stringify({ stratejiler: [{ id: "a", ad: "A" }], islemler: [ESKI] })), ["tamam", 1, 1, true], "depo: geçerli");
  t.esit(await depo(JSON.stringify({ islemler: [ESKI] })), ["tamam", 1, 0, true], "depo: stratejiler yoksa boş dizi");
  for (const m of ["<html>", "{bozuk", "[1,2]", "null", "5", JSON.stringify({ a: 1 })]) t.esit((await depo(m))[0], "bozuk", `depo: okunamayan kayıt salt okunur (${m})`);
  t.esit(c(() => { localStorage.setItem("backtest-defter-ayar", "{x"); return dfAyarOku(); }), {}, "defter ayarı bozuksa boş");

  // ─── İçe/dışa aktarma ──────────────────────────────────────────────────────
  const kucuk = ornekDefter(50, 9).defter;
  const tam = { ...kucuk, ekAlan: "korunur", islemler: [...kucuk.islemler, { id: "bozuk-kayit", tarih: "yok" }] };
  const gd = c((ham) => {
    const json = dfJsonYedek(ham, new Date("2024-10-01T08:00:00Z"));
    const v = JSON.parse(json);
    const geri = dfYedekCoz(json);
    return { anahtarlar: Object.keys(v), surum: v.surum, tarih: v.disaAktarim, islemSay: v.islemler.length, ekAlan: v.ekAlan, ayni: JSON.stringify(v.islemler) === JSON.stringify(ham.islemler),
             geriIslem: geri.islemler, geriStrateji: geri.stratejiler, gecersiz: geri.gecersiz };
  }, tam);
  t.esit([gd.anahtarlar, gd.surum, gd.tarih, gd.islemSay, gd.ekAlan, gd.ayni], [["surum", "disaAktarim", "ekAlan", "stratejiler", "islemler"], 1, "2024-10-01T08:00:00.000Z", 51, "korunur", true],
    "JSON yedeği eski biçimde; ham diziler (okunamayan kayıt dahil) aynen");
  t.esit(gd.geriIslem, kucuk.islemler, "gidiş-dönüş: geçerli işlemler birebir aynı");
  t.esit(gd.geriStrateji, kucuk.stratejiler, "gidiş-dönüş: stratejiler (kural, arşiv alanları dahil) aynı");
  t.esit(gd.gecersiz, [{ sira: 50, hata: "tarih geçersiz" }], "gidiş-dönüş: geçersiz kayıt sayılır, alınmaz");
  t.esit(c(() => [dfYedekCoz("<html>").hata, dfYedekCoz('{"islemler":[]}').hata, dfYedekCoz("[]").hata].map(Boolean)), [true, true, true], "yedek olmayan dosya reddedilir");
  // Eski defterin yedeği (surum 1, disaAktarim) okunur.
  t.esit(c((k) => dfYedekCoz(JSON.stringify({ surum: 1, disaAktarim: "2024-01-01T00:00:00.000Z", stratejiler: [{ id: "s1", ad: "Kırılım", kart: "H3" }], islemler: [k] })).islemler.length, REPLAY_ESKI), 1, "eski defterin yedeği okunur");

  // Değiştir: defter dosyadakiyle değişir.
  const plan = (mevcut, dosyaHam, kip) => c((m, d, k) => {
    const p = dfIcePlan(m, dfYedekCoz(JSON.stringify(d)), k);
    return { ...p, sonucIslem: p.sonuc.islemler.map((i) => [i.id, i.stratejiId]), sonucStrateji: p.sonuc.stratejiler.map((s) => s.id), sonuc: undefined };
  }, mevcut, dosyaHam, kip);
  const mevcut = { stratejiler: [{ id: "x1", ad: "wyckoff spring" }, { id: "s-kirilim", ad: "Kırılım ve geri test" }], islemler: kucuk.islemler.slice(0, 30), baskaAlan: 1 };
  const d1 = await plan(mevcut, tam, "degistir");
  t.esit([d1.yeniIslem, d1.silinecekIslem, d1.yeniStrateji, d1.silinecekStrateji, d1.gecersiz, d1.sonucIslem.length, d1.sonucStrateji], [50, 30, 4, 2, 1, 50, kucuk.stratejiler.map((s) => s.id)], "değiştir: dosyadaki 50 işlem ve 4 strateji, geçersiz kayıt alınmaz");
  // Birleştir: kimliği olan atlanır, yeni olan eklenir; adı aynı strateji yeniden eklenmez, işlemleri ona bağlanır.
  const tekrarli = { ...tam, islemler: [...tam.islemler, { ...kucuk.islemler[40] }] };
  const d2 = await plan(mevcut, tekrarli, "birlestir");
  t.esit([d2.yeniIslem, d2.tekrarIslem, d2.yeniStrateji, d2.eslesenStrateji, d2.gecersiz], [20, 31, 2, 1, 1], "birleştir: 20 yeni, 30 defterde + 1 dosyada tekrar, 2 yeni strateji, 1 adla eşlenen");
  t.esit(d2.sonucStrateji, ["x1", "s-kirilim", "s-vwap", "s-eski"], "birleştir: mevcut stratejiler yerinde, yeniler sonda");
  t.esit(d2.sonucIslem.slice(0, 30), mevcut.islemler.map((i) => [i.id, i.stratejiId]), "birleştir: mevcut işlemler değişmedi");
  const eklenen = d2.sonucIslem.slice(30);
  t.esit(eklenen.map((x) => x[0]), kucuk.islemler.slice(30).map((i) => i.id), "birleştir: eklenenler dosyadaki sırayla");
  t.esit(eklenen.filter((x, k) => kucuk.islemler[30 + k].stratejiId === "s-spring").every((x) => x[1] === "x1"), true, "birleştir: adı aynı stratejinin işlemleri mevcut stratejiye bağlandı");
  t.esit(c((m) => { const p = dfIcePlan(m, { stratejiler: [], islemler: [], gecersiz: [] }, "birlestir"); return [p.sonuc.baskaAlan, p.sonuc.islemler.length]; }, mevcut), [1, 30], "birleştir: defterin öbür alanları korunur");
  // Birleştirip yeniden birleştirmek bir şey eklemez.
  t.esit(c((m, d) => { const dosya = dfYedekCoz(JSON.stringify(d)); const bir = dfIcePlan(m, dosya, "birlestir").sonuc; return dfIcePlan(bir, dosya, "birlestir").yeniIslem; }, mevcut, tam), 0, "aynı dosya ikinci kez birleşince yeni işlem yok");

  // ─── CSV ───────────────────────────────────────────────────────────────────
  const csv = c(() => {
    const l = dfDefterCoz({ islemler: [
      { id: "c1", olusturma: 0, stratejiId: "s", parite: "BTCUSDT", zd: "4h", tarih: "2024-01-01", yon: "long", giris: 100, stop: 90, hedef: 120, cikis: 120, link: "https://x.y/a;b", not: 'Replay · hedef · "tırnak"; ve\nyeni satır', girisT: 1704110400, cikisT: 1704139200 },
      { id: "c2", parite: "ETHUSDT", tarih: "2024-01-02", yon: "short", giris: 2000.5, stop: 2010.5, cikis: 1990.5 }] }, null).islemler;
    return dfCsv(l, (i) => (i.stratejiId === "s" ? "Spring; A" : "Stratejisiz"));
  });
  const csvSatir = csv.replace(/^﻿/, "").split("\r\n");
  t.dogru(csv.startsWith("﻿"), "CSV: UTF-8 BOM ile başlar (Excel Türkçe karakterleri doğru açar)");
  t.esit(csvSatir[0].split(";"), ["tarih", "giris_utc", "cikis_utc", "parite", "zaman_dilimi", "yon", "strateji", "giris", "stop", "hedef", "cikis", "kapanis_nedeni", "brut_r", "maliyet_r", "net_r", "sure_saat", "not", "link", "kimlik"], "CSV başlığı");
  t.esit(csvSatir[1], '2024-01-01;2024-01-01 12:00;2024-01-01 20:00;BTCUSDT;4h;Long;"Spring; A";100;90;120;120;hedef;2;0,1;1,9;8;"Replay · hedef · ""tırnak""; ve\nyeni satır";"https://x.y/a;b";c1'.split("\r\n")[0] + "", "CSV: ilk satır (noktalı virgül ve tırnak kaçışı, ondalık virgül)");
  t.esit(csvSatir.at(-1), "", "CSV satır sonu CRLF");
  t.esit(csvSatir[csvSatir.length - 2], "2024-01-02;;;ETHUSDT;;Short;Stratejisiz;2000,5;2010,5;;1990,5;elle;1;2,0005;-1,0005;;;;c2", "CSV: eksik alanlar boş, short R işareti");

  // ─── Dağılım ve biçim ──────────────────────────────────────────────────────
  const H = c((l) => dfHistogram(l), [-1.1, -1.1, -0.1, 1.9, 2.4, 2.9, 0.05]);
  t.esit([H.genislik, H.bas, H.sayilar.reduce((a, x) => a + x, 0)], [0.25, -1.25, 7], "histogram: kutu 0,25R, toplam işlem sayısı korunur");
  t.esit(H.sayilar[0], 2, "histogram: −1,1 iki kez ilk kutuda");
  const H2 = c((l) => dfHistogram(l), [...Array.from({ length: 200 }, (_, k) => (k % 7) - 2), 80, -60]);
  t.esit([H2.sayilar.length <= 48, H2.kesikAlt, H2.kesikUst, H2.sayilar.reduce((a, x) => a + x, 0)], [true, true, true, 202], "histogram: aykırı değerler uç kutulara, en çok 48 kutu");
  t.esit(c(() => [dfSureYaz(1800), dfSureYaz(3600), dfSureYaz(5400), dfSureYaz(47 * 3600), dfSureYaz(3 * 86400 + 43200), dfSureYaz(null)]), ["30 dk", "1 sa", "1,5 sa", "47 sa", "3,5 gün", "—"], "süre yazımı");
  t.esit(c(() => [dfPfYaz(null), dfPfYaz(Infinity), dfPfYaz(1.2345), dfTarihYaz("2024-03-09"), dfZamanYaz(1704110400)]), ["—", "∞", "1,23", "09.03.2024", "01.01.2024 12:00"], "profit factor, tarih ve zaman yazımı");
};
