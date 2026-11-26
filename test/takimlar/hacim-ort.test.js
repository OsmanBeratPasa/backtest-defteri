"use strict";

// Hacim ortalaması göstergesi: saf hesap (ilk N-1 mumda null, elle hesaplanan örnek),
// varsayılan kapalı, açma/kapama, uzunluk değişimi (1-500), replay'de gelecek sızıntısı yok,
// artımlı = baştan hesap, tema değişimi ve kalıcılık.
const { DEPO, replayKonumu, ac, yenile, depoOku } = require("./_yardimci");

module.exports = async (t) => {
  const s = await ac(t, { [DEPO.konum]: replayKonumu() });

  const menuAc = async () => {
    if (!(await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open")))) await s.ogeyeTikla("#gostergeler");
  };
  const menuKapat = async () => {
    if (await s.calistir(() => document.querySelector("#gosterge-menu").matches(":popover-open"))) await s.tus("Escape");
    await s.calistir(() => { if (typeof pencere !== "undefined") pencere.kapat(); document.activeElement.blur(); });
  };

  // Bağımsız kaba kuvvet hesap: k. mumdaki N mumluk hacim ortalaması.
  const kabaHacimOrt = (k, n) => s.calistir((k, n) => {
    if (k < n - 1) return null;
    let toplam = 0;
    for (let j = k - n + 1; j <= k; j++) toplam += durum.mumlar[j][5];
    return toplam / n;
  }, k, n);

  const seriDurumu = () => s.calistir(() => {
    const d = hacimOrtSerisi.data();
    return {
      gorunur: hacimOrtSerisi.options().visible,
      olcek: hacimOrtSerisi.options().priceScaleId,
      renk: hacimOrtSerisi.options().color,
      adet: d.length,
      ilk: d[0] ? { time: d[0].time, value: d[0].value } : null,
      son: d.at(-1) ? { time: d.at(-1).time, value: d.at(-1).value } : null,
      sonMum: durum.mumlar[durum.bitis][0],
      pencere: durum.bitis - durum.ofset + 1,
    };
  });

  const seriKontrol = async (ad, n, mumlar) => {
    for (const k of mumlar) {
      const nkt = await s.calistir((k) => {
        const t = durum.mumlar[k][0];
        return hacimOrtSerisi.data().find((x) => x.time === t) || null;
      }, k);
      const beklenen = await kabaHacimOrt(k, n);
      if (beklenen == null) {
        t.esit(nkt, null, `${ad}: ${k}. mumda değer yok`);
      } else {
        t.dogru(!!nkt, `${ad}: ${k}. mumda değer var`);
        t.yakin(nkt.value, beklenen, 1e-9, `${ad}: ${k}. mumda kaba kuvvetle aynı`);
      }
    }
  };

  const uzunlukYaz = async (deger) => {
    await s.ogeyeTikla("#hacim-ort-uzunluk", { sayi: 3 });
    await s.yaz(deger);
    await s.kare(2);
  };

  // ─── 1. Saf hesap: elle hesaplanmış örneklerle ──────────────────────────────
  const saf = await s.calistir(() => {
    const m = [10, 20, 30, 40, 50, 60].map((v, k) => [1000 + k * 60, 1, 2, 1, 2, v]);
    const gizli = m.map((x) => [...x]);
    gizli[4][5] = 999999;
    gizli[5][5] = 999999;
    return {
      u3: hacimOrtHesapla(m, 5, 3),
      u1: hacimOrtHesapla(m, 5, 1),
      u6: hacimOrtHesapla(m, 5, 6),
      u10: hacimOrtHesapla(m, 5, 10),
      dilim: hacimOrtHesapla(m, 5, 3, 3),
      sizinti: hacimOrtHesapla(gizli, 3, 3),
    };
  });
  t.esit(saf.u3, [null, null, 20, 30, 40, 50], "saf hesap N=3: ilk 2 mumda null, sonrası elle hesaplanan [20,30,40,50]");
  t.esit(saf.u1, [10, 20, 30, 40, 50, 60], "saf hesap N=1: mum hacimlerine eşit");
  t.esit(saf.u6, [null, null, null, null, null, 35], "saf hesap N=6: yalnızca son mumda 35");
  t.esit(saf.u10, [null, null, null, null, null, null], "saf hesap N=10 (mum sayısından büyük): hepsi null");
  t.esit(saf.dilim, [30, 40, 50], "saf hesap alt aralık [3..5]: [30,40,50]");
  t.esit(saf.sizinti, [null, null, 20, 30], "saf hesap bitis=3 iken sonraki mumlar sonucu etkilemez");

  // ─── 2. İlk açılış: varsayılan kapalı ──────────────────────────────────────
  let d = await seriDurumu();
  t.esit([await s.calistir(() => gosterge.acik("hacim-ort")), d.gorunur, d.olcek, d.adet],
    [false, false, "hacim", 0], "ilk açılışta kapalı, fiyat ölçeği 'hacim', veri boş");

  await menuAc();
  t.esit(await s.calistir(() => [
    document.querySelector("#hacim-ort-ac").checked,
    document.querySelector("#hacim-ort-uzunluk").value,
  ]), [false, "20"], "menü: anahtar kapalı, varsayılan uzunluk 20");

  // ─── 3. Açma ve kaba kuvvet karşılaştırması ────────────────────────────────
  const i0 = await s.calistir(() => durum.i);
  await s.ogeyeTikla("#hacim-ort-ac");
  await s.kare(3);
  d = await seriDurumu();
  t.dogru(d.gorunur && d.adet === d.pencere && d.son.time === d.sonMum, "açılınca görünür ve pencerenin tamamında");
  await seriKontrol("varsayılan 20", 20, [i0, i0 - 1, i0 - 5, i0 - 19, i0 - 20, i0 - 100]);

  // Verinin en başına gidince ilk N-1 (19) mumda değer üretilmez.
  await menuKapat();
  await s.calistir(() => gorunumuKur(0, 60));
  await s.kare(3);
  const basDurum = await s.calistir(() => ({
    ofset: durum.ofset,
    bitis: durum.bitis,
    adet: hacimOrtSerisi.data().length,
    ilkZaman: hacimOrtSerisi.data()[0]?.time ?? null,
    m19Zaman: durum.mumlar[19][0],
  }));
  t.esit([basDurum.ofset, basDurum.ilkZaman, basDurum.adet],
    [0, basDurum.m19Zaman, basDurum.bitis - 19 + 1], "verinin başında ilk 19 mumda nokta yok; 20. mumda (indeks 19) başlar");
  await seriKontrol("verinin başı N=20", 20, [0, 18, 19, 20]);

  await s.calistir(() => sagaYasla(true));
  await s.kare(3);

  // ─── 4. Uzunluk değişimi ve geçersiz girdi koruması ────────────────────────
  await menuAc();
  await uzunlukYaz("10");
  t.esit(await s.calistir(() => ayar.hacimOrtUzunluk), 10, "uzunluk 10 ayara yazıldı");
  await seriKontrol("uzunluk 10", 10, [i0, i0 - 1, i0 - 15]);

  for (const gecersiz of ["0", "501"]) {
    await uzunlukYaz(gecersiz);
    t.esit(await s.calistir(() => [
      document.querySelector("#hacim-ort-uzunluk").classList.contains("hatali"),
      ayar.hacimOrtUzunluk,
    ]), [true, 10], `geçersiz değer (${gecersiz}) uygulanmaz, kutu kızarır`);
  }

  await uzunlukYaz("1");
  await seriKontrol("sınır N=1", 1, [i0, i0 - 4]);
  await uzunlukYaz("500");
  await seriKontrol("sınır N=500", 500, [i0, i0 - 10]);

  await uzunlukYaz("35");
  await seriKontrol("uzunluk 35", 35, [i0, i0 - 3, i0 - 30]);

  // Geçersiz değer yazılıp change gönderilince son geçerli değere (35) döner ve hata sınıfı kalkar.
  await uzunlukYaz("999");
  await s.calistir(() => {
    const el = document.querySelector("#hacim-ort-uzunluk");
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.blur();
  });
  await s.kare(2);
  t.esit(await s.calistir(() => [
    document.querySelector("#hacim-ort-uzunluk").value,
    document.querySelector("#hacim-ort-uzunluk").classList.contains("hatali"),
    ayar.hacimOrtUzunluk,
  ]), ["35", false, 35], "change sonrası geçersiz girdi kayıtlı değere (35) döner");
  await menuKapat();

  // ─── 5. Replay: artımlı = baştan, gelecek sızıntısı yok, geri alma ─────────
  const ADIM = 15;
  for (let k = 0; k < ADIM; k++) await s.tus("ArrowRight");
  await s.kare(2);
  const i1 = await s.calistir(() => durum.i);
  t.esit(i1, i0 + ADIM, `${ADIM} mum ilerlendi`);
  await seriKontrol("artımlı 35", 35, [i1, i1 - 1, i1 - 14]);
  const artimli = await s.calistir(() => hacimOrtSerisi.data().slice(-20).map((x) => [x.time, x.value]));

  await yenile(s);
  const bastan = await s.calistir(() => hacimOrtSerisi.data().slice(-20).map((x) => [x.time, x.value]));
  t.esit(artimli, bastan, "artımlı hesap = yenileme sonrası baştan hesap (bit bit)");

  // Gelecekteki mumlar değiştirilince değer değişmez.
  const oncekiSon = await s.calistir(() => hacimOrtSerisi.data().slice(-30).map((x) => [x.time, x.value]));
  const bozulan = await s.calistir(() => {
    let n = 0;
    for (let k = durum.i + 1; k < durum.mumlar.length; k++) {
      durum.mumlar[k][5] = durum.mumlar[k][5] * 100 + 1e9;
      n++;
    }
    gosterge.bul("hacim-ort").kur();
    return n;
  });
  await s.kare(2);
  t.dogru(bozulan > 100, `gelecekteki ${bozulan} mumun hacmi değiştirildi`);
  t.esit(await s.calistir(() => hacimOrtSerisi.data().slice(-30).map((x) => [x.time, x.value])), oncekiSon,
    "gelecekteki mumlar hacim ortalamasını etkilemez");

  // Karşı kontrol: mevcut son açık mumun hacmi değişince değer değişir.
  const asilHacim = await s.calistir(() => durum.mumlar[durum.i][5]);
  await s.calistir((v) => {
    durum.mumlar[durum.i][5] = v * 50 + 1e7;
    gosterge.bul("hacim-ort").kur();
  }, asilHacim);
  await s.kare(2);
  t.dogru(await s.calistir((once) => hacimOrtSerisi.data().at(-1).value !== once, oncekiSon.at(-1)[1]),
    "karşı kontrol: son açık mumun hacmi değişince ortalama değişir");
  await s.calistir((v) => {
    durum.mumlar[durum.i][5] = v;
    for (let k = durum.i + 1; k < durum.mumlar.length; k++) durum.mumlar[k][5] = (durum.mumlar[k][5] - 1e9) / 100;
    gosterge.bul("hacim-ort").kur();
  }, asilHacim);
  await s.kare(2);

  // Bir mum geri (←): son nokta geri çekilen mumda biter ve doğru hesaplanır.
  await s.tus("ArrowLeft");
  await s.kare(2);
  t.esit(await s.calistir(() => [durum.i, hacimOrtSerisi.data().at(-1).time, durum.mumlar[durum.i][0]]),
    [i1 - 1, await s.calistir(() => durum.mumlar[durum.i][0]), await s.calistir(() => durum.mumlar[durum.i][0])],
    "bir mum geri alınınca son nokta yeni durum.i'ye döner");
  await seriKontrol("geri alma sonrası", 35, [i1 - 1, i1 - 2]);

  // ─── 6. Tema değişimi ──────────────────────────────────────────────────────
  await s.tema(true);
  await s.kare(2);
  const koyuRenk = await s.calistir(() => [hacimOrtSerisi.options().color, masaRengi("gosterge-4"), masaRengi("gosterge-3")]);
  t.esit(koyuRenk.slice(0, 2), ["#56c6dc", "#56c6dc"], "koyu temada seri rengi --m-gosterge-4");
  t.dogru(koyuRenk[0] !== koyuRenk[2], "koyu temada çapalı VWAP'ın rengiyle (--m-gosterge-3) aynı değil");
  await s.tema(false);
  await s.kare(2);
  const acikRenk = await s.calistir(() => [hacimOrtSerisi.options().color, masaRengi("gosterge-4"), masaRengi("gosterge-3")]);
  t.esit(acikRenk.slice(0, 2), ["#1188a8", "#1188a8"], "açık temada seri rengi --m-gosterge-4");
  t.dogru(acikRenk[0] !== acikRenk[2], "açık temada çapalı VWAP'ın rengiyle aynı değil");
  t.dogru(koyuRenk[0] !== acikRenk[0], "tema değişince hacim ortalaması rengi güncellenir");

  // ─── 7. Kapama ve kalıcılık ────────────────────────────────────────────────
  t.esit(await depoOku(s, DEPO.ayar), { gosterge: { "hacim-ort": true }, hacimOrtUzunluk: 35 },
    "açık durumu ve uzunluk ayar deposunda saklanır");
  await menuAc();
  await s.ogeyeTikla("#hacim-ort-ac");
  await s.kare(2);
  d = await seriDurumu();
  t.esit([d.gorunur, d.adet], [false, 0], "kapatılınca seri gizlenir ve boşaltılır");
  await menuKapat();

  await s.tus("ArrowRight");
  await s.kare(2);
  t.esit((await seriDurumu()).adet, 0, "kapalıyken yeni mum gelince boş kalır");

  await yenile(s);
  d = await seriDurumu();
  t.esit([
    await s.calistir(() => gosterge.acik("hacim-ort")),
    d.gorunur,
    d.adet,
    await s.calistir(() => [document.querySelector("#hacim-ort-ac").checked, document.querySelector("#hacim-ort-uzunluk").value]),
  ], [false, false, 0, [false, "35"]], "yenilemede kapalı durumu ve 35 uzunluğu korunur");

  t.esit(s.hatalar, [], "sayfada hata yok");
};
