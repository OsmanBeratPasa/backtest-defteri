"use strict";

// Market Profile (TPO): saf hesap (elle hesaplanmış örnek, oturum sınırları, yuvarlak adım, kesim) ve gösterge
// (menüden aç, değerler bağımsız hesapla aynı, 15m verisinden, replay'de sızıntı yok, ayarlar ve yenileme).
const { DEPO, replayKonumu, ac, yenile, metin } = require("./_yardimci");

module.exports = async (t) => {
  // ─── Saf hesap ─────────────────────────────────────────────────────────────
  const b = t.betik("test/takimlar/_sahte-dom.js", "ortak.js", "js/cekirdek.js", "js/hesap/hacim-profili.js", "js/hesap/market-profili.js");
  // Elle: adım 10. p0 100–125 → satır 10–12, p1 115–130 → 11–13, p2 105–118 → 10–11.
  // Satırlar (10..13): [p0,p2], [p0,p1,p2], [p0,p1], [p1] → TPO [2,3,2,1], toplam 8, POC satır 1 (110–120).
  // VA %70 (hedef 5,6): POC 3; üstteki iki satır 2+1=3, alttaki bir satır 2 → üst katılır: 6 → satırlar 1..3.
  const p = b.calistir(() => {
    const liste = [
      { p: 0, yuksek: 125, dusuk: 100, acilis: 110, kapanis: 120 },
      { p: 1, yuksek: 130, dusuk: 115, acilis: 120, kapanis: 117 },
      { p: 2, yuksek: 118, dusuk: 105, acilis: 117, kapanis: 108 },
    ];
    return mpProfil(liste, 1800, 10, { degerAlani: 0.7 });
  });
  t.esit([p.taban, p.satirSayisi, p.satirlar, p.tpo, p.toplamTpo], [100, 4, [[0, 2], [0, 1, 2], [0, 1], [1]], [2, 3, 2, 1], 8], "elle: satırlar ve TPO'lar");
  t.esit([p.pocSatir, p.poc, p.vaAltSatir, p.vaUstSatir, p.val, p.vah, p.vaTpo], [1, 115, 1, 3, 110, 140, 6], "elle: POC 115, VA 110–140");
  t.esit([p.ibDusuk, p.ibYuksek, p.acilis, p.kapanis, p.dusuk, p.yuksek], [100, 130, 110, 108, 100, 130], "elle: IB (ilk iki 30m periyot), açılış, kapanış, uçlar");
  t.esit(b.calistir(() => [mpHarf(0), mpHarf(25), mpHarf(26), mpHarf(51), mpHarf(52)]), ["A", "Z", "a", "z", "A"], "harfler A–Z, a–z, sonra baştan");
  t.esit(b.calistir(() => [mpYuvarlakAdim(37), mpYuvarlakAdim(12), mpYuvarlakAdim(25), mpYuvarlakAdim(0.3), mpYuvarlakAdim(100), mpYuvarlakAdim(0)]),
    [50, 20, 25, 0.5, 100, 0], "yuvarlak adım (1, 2, 2,5, 5 × 10^k)");
  const ca = Date.UTC(2024, 0, 10, 15) / 1000; // 10.01.2024 çarşamba 15:00
  t.esit(b.calistir((t) => [mpOturumBasi(t, "gun"), mpOturumBasi(t, "hafta")], ca),
    [Date.UTC(2024, 0, 10) / 1000, Date.UTC(2024, 0, 8) / 1000], "oturum başı: gün 00:00 UTC, hafta pazartesi");

  // Periyotlar: 15m mumlar 30m periyotlarda birleşir; kesimden sonra KAPANAN mum girmez.
  const T = Date.UTC(2024, 0, 1) / 1000;
  const mumlar = [0, 1, 2, 3, 4].map((k) => [T + k * 900, 100 + k, 110 + k, 90 + k, 105 + k, 1]);
  const per = b.calistir((m, T) => mpPeriyotlar(m, 900, T, T + 86400, 1800, T + 3 * 900), mumlar, T);
  t.esit(per, { periyot: 1800, liste: [{ p: 0, yuksek: 111, dusuk: 90, acilis: 100, kapanis: 106 }, { p: 1, yuksek: 112, dusuk: 92, acilis: 102, kapanis: 107 }] },
    "periyotlar: iki 15m mum bir 30m periyot; kesimden sonra kapanan mum (3., 4.) yok");
  t.esit(b.calistir((m, T) => mpPeriyotlar(m, 3600, T, T + 86400, 1800).periyot, mumlar, T), 3600, "periyot mum süresinden kısa olamaz");

  // ─── Gösterge ──────────────────────────────────────────────────────────────
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });
  const menuAc = async () => {
    if (!(await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")))) await s.ogeyeTikla("#gostergeler");
  };
  const menuKapat = async () => {
    if (await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open"))) await s.tus("Escape");
    await s.calistir(() => { if (typeof pencere !== "undefined") pencere.kapat(); document.activeElement.blur(); });
  };
  const durumu = () => s.calistir(() => ({
    sayi: mpGosterge.oturumlar.length, zd: mpGosterge.zd, bekliyor: mpGosterge.bekliyor, hesap: mpGosterge.hesapSayisi,
    son: (({ satirlar, ...p }) => p)(mpGosterge.oturumlar.at(-1)?.profil ?? {}), sonZd: mpGosterge.oturumlar.at(-1)?.zd,
    cizilen: mpCizim.cizilen,
  }));
  // Bağımsız hesap (kaba kuvvet): 15m mumları elle süzülür, her periyot her satıra tek tek bakılarak sayılır.
  const bagimsiz = (t0, adim) => s.calistir((t0, adim) => {
    const saat = durum.replay ? replaySaati() : Infinity;
    const m = window.VERI.BTCUSDT_15m.filter((x) => x[0] >= t0 && x[0] < t0 + 86400 && x[0] + 900 <= saat);
    const per = new Map();
    for (const x of m) {
      const k = Math.floor((x[0] - t0) / 1800), q = per.get(k);
      if (!q) per.set(k, { y: x[2], d: x[3] }); else { q.y = Math.max(q.y, x[2]); q.d = Math.min(q.d, x[3]); }
    }
    let alt = Infinity, ust = -Infinity;
    for (const q of per.values()) { alt = Math.min(alt, Math.floor(q.d / adim + 1e-9)); ust = Math.max(ust, Math.floor(q.y / adim + 1e-9)); }
    const tpo = [];
    for (let r = alt; r <= ust; r++) {
      let n = 0;
      for (const q of per.values()) if (Math.floor(q.d / adim + 1e-9) <= r && r <= Math.floor(q.y / adim + 1e-9)) n++;
      tpo.push(n);
    }
    return { tpo, taban: alt * adim, periyot: per.size };
  }, t0, adim);

  t.esit(await s.calistir(() => [gosterge.acik("market-profili"), mpGosterge.oturumlar.length, mpGosterge.hesapSayisi]), [false, 0, 0], "ilk açılışta kapalı, hesap yok");
  await menuAc();
  t.esit(await s.calistir(() => [document.querySelector("#market-profili-ac").checked, document.querySelector('[name="mp-oturum"]:checked').value,
    document.querySelector('[name="mp-periyot"]:checked').value, document.querySelector('[name="mp-satir"]:checked').value, document.querySelector("#mp-deger").value,
    document.querySelector('[name="mp-gorunum"]:checked').value, document.querySelector("#mp-ib").checked]),
    [false, "gun", "1800", "30", "70", "blok", true], "menü varsayılanları: kapalı, gün, 30m, 30 satır, %70, blok, IB");
  t.esit(await metin(s, "#mp-bilgi"), "Kapalı", "bilgi satırı: Kapalı");

  await s.ogeyeTikla("#market-profili-ac");
  await s.bekleKosul(() => mpGosterge.oturumlar.length > 0 && mpGosterge.zd === "15m" && !mpGosterge.bekliyor, { ad: "15m verisiyle TPO" });
  await s.kare(3);
  let d = await durumu();
  t.dogru(d.sayi >= 2 && d.cizilen >= 1, `görünen oturumlar hesaplandı ve çizildi (${d.sayi} oturum, ${d.cizilen} çizildi)`);
  t.esit([d.sonZd, d.son.t0, d.son.periyot], ["15m", Date.UTC(2024, 0, 9) / 1000, 1800], "son oturum 09.01.2024, 15m mumlarından, 30m periyot");
  // Replay saati 10.01 00:00: 09.01'in bütün 48 periyodu kapanmış.
  let k = await bagimsiz(d.son.t0, d.son.adim);
  t.esit([d.son.tpo, d.son.taban, d.son.periyotSayisi], [k.tpo, k.taban, k.periyot], "TPO'lar kaba kuvvet hesabıyla aynı");
  t.esit(d.son.periyotSayisi, 48, "günde 48 periyot");
  t.dogru(d.son.val < d.son.poc && d.son.poc < d.son.vah && d.son.vaTpo >= 0.7 * d.son.toplamTpo, "VAL < POC < VAH, VA TPO'ların en az %70'i");
  t.dogru((await metin(s, "#mp-bilgi")).includes("15m mumlarından · son oturum: POC"), "bilgi satırı son oturumu yazar");
  t.esit(await s.calistir(() => mpKatmani.priceAxisViews().length), 3, "fiyat ekseninde TPO POC / VAH / VAL");
  await menuKapat();
  await s.kare(4);
  await s.ekranGoruntusu(t.cikti("market-profili-blok.png"));

  // ─── Replay'de sızıntı yok ─────────────────────────────────────────────────
  // Bir mum geri: replay saati 09.01 20:00; son oturum o anda kesilir. Gelecekteki her mum bozulunca sonuç değişmez.
  await s.tus("ArrowLeft");
  await s.kare(3);
  d = await durumu();
  t.esit(d.son.periyotSayisi, 40, "bir 4h mum geri: son oturumda 40 periyot (20:00'a kadar)");
  k = await bagimsiz(d.son.t0, d.son.adim);
  t.esit(d.son.tpo, k.tpo, "geri alınca da kaba kuvvetle aynı");
  const boz = (kat) => s.calistir((kat) => {
    const saat = replaySaati();
    let n = 0;
    for (const [a, m] of Object.entries(window.VERI)) {
      const sure = ZD[a.split("_")[1]];
      for (const x of m) if (x[0] + sure > saat) { x[2] *= kat; x[3] /= kat; n++; }
    }
    gosterge.bul("market-profili").kur();
    return n;
  }, kat);
  const n = await boz(3);
  await s.kare(3);
  const sonra = await durumu();
  t.dogru(n > 1000 && sonra.hesap > d.hesap, `gelecekteki ${n} mum bozuldu, yeniden hesaplandı`);
  t.esit(sonra.son, d.son, "sızıntı yok: gelecek değişince profil aynı");
  await boz(1 / 3);
  await s.tus("ArrowRight");
  await s.kare(3);

  // ─── Ayarlar (gerçek fareyle) ve yenileme ──────────────────────────────────
  await menuAc();
  await s.ogeyeTikla('[name="mp-oturum"][value="hafta"]');
  await s.ogeyeTikla('[name="mp-periyot"][value="14400"]');
  await s.ogeyeTikla('[name="mp-gorunum"][value="harf"]');
  await s.ogeyeTikla("#mp-ib");
  await s.kare(3);
  d = await durumu();
  t.esit([d.son.t0, d.son.periyot, d.son.periyotSayisi], [Date.UTC(2024, 0, 8) / 1000, 14400, 12], "haftalık oturum (pazartesi 08.01), 4h periyot, iki günde 12 periyot");
  t.esit(await s.calistir(() => ayar.marketProfili), { oturum: "hafta", periyot: 14400, satir: 30, degerAlani: 70, gorunum: "harf", ib: false }, "ayarlar ayar.marketProfili'nde");
  await menuKapat();
  await s.kare(3);
  await s.ekranGoruntusu(t.cikti("market-profili-hafta-harf.png"));
  await yenile(s);
  await s.bekleKosul(() => mpGosterge.oturumlar.length > 0 && !mpGosterge.bekliyor, { ad: "yenilemeden sonra TPO" });
  t.esit(await s.calistir(() => [gosterge.acik("market-profili"), ayar.marketProfili.oturum, ayar.marketProfili.gorunum]), [true, "hafta", "harf"], "açık/kapalı ve ayarlar yenilemede korunur");

  // Kapatınca hesap ve etiketler kalkar.
  await menuAc();
  await s.ogeyeTikla("#market-profili-ac");
  await s.kare(3);
  t.esit(await s.calistir(() => [gosterge.acik("market-profili"), mpGosterge.oturumlar.length, mpKatmani.priceAxisViews().length]), [false, 0, 0], "kapatınca profil ve etiketler kalkar");
  await menuKapat();

  t.esit(s.hatalar, [], "sayfada hata yok");
};
