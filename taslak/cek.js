"use strict";
// Masa taslağının ekran görüntüleri. Takım değildir; proje kökünden elle çalıştırılır:
//
//   node test/kos.js taslak/cek.js
//
// taslak/cikti/masa-<boyut>-<tema>-<durum>.png yazar; ayrıca seçili çizim ve sağ sütun kapalı hâlleri.
const path = require("node:path");

const CIKTI = path.join(__dirname, "cikti");
const BOYUTLAR = [[1366, 768], [1920, 1080]];

module.exports = async (t) => {
  const s = await t.sayfa("taslak/masa.html", { genislik: 1366, yukseklik: 768 });
  await s.bekleKosul(() => !!window.taslak, { ad: "taslak hazır", sure: 20000 });
  const cek = async (ad) => {
    await s.fare("mouseMoved", 2, 2);
    await s.bekle(150);
    await s.kare(3);
    await s.ekranGoruntusu(path.join(CIKTI, ad + ".png"));
  };
  const tasma = () => s.calistir(() => {
    const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight, kotu = [];
    for (const el of document.querySelectorAll(".ust, .satir, .arac, .sag, .serit, .bolum, .liste")) {
      if (el.scrollWidth > el.clientWidth + 1) kotu.push(`yatay taşma: ${el.className} ${el.scrollWidth}>${el.clientWidth}`);
    }
    for (const el of document.querySelectorAll(".ust *, .serit *, .sag *:not(.liste *)")) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > W + 0.5 || r.bottom > H + 0.5)) kotu.push(`ekran dışı: ${el.tagName}.${el.className} ${Math.round(r.right)},${Math.round(r.bottom)}`);
    }
    const emir = document.querySelector(".emir");
    if (emir.scrollHeight > emir.clientHeight + 1) kotu.push("emir bölümü kesiliyor");
    // Listeler kendi içinde kayar; tamamı görünen satır sayısı yazılır (bilgi)
    const gorunen = (sec) => { const ul = document.querySelector(sec), r = ul.getBoundingClientRect();
      return [...ul.children].filter((li) => li.getBoundingClientRect().bottom <= r.bottom + 0.5).length + "/" + ul.children.length; };
    window.__bilgi = `işlem listesi ${gorunen("#islem-liste")}, olaylar ${gorunen("#olay-liste")}`;
    return kotu;
  });

  for (const [w, h] of BOYUTLAR) {
    await s.boyut(w, h);
    await s.yenile();
    await s.bekleKosul(() => !!window.taslak, { ad: "taslak hazır", sure: 20000 });
    for (const tema of ["dark", "light"]) {
      await s.calistir((tm) => window.taslak.temaAyarla(tm), tema);
      for (const durum of ["kapali", "hazir", "acik"]) {
        await s.calistir((d) => window.taslak.durumKur(d), durum);
        await cek(`masa-${w}-${tema === "dark" ? "koyu" : "acik"}-${durum}`);
        const k = await tasma();
        t.dogru(!k.length, `${w}×${h} ${tema} ${durum}: ${k.join("; ")}`);
        if (tema === "dark") t.bilgi(`${w}×${h} ${durum}: ` + await s.calistir(() => window.__bilgi));
      }
      // Seçili çizim (ikinci satır çizim ayarlarına döner) ve sağ sütun kapalı
      await s.calistir(() => { window.taslak.durumKur("acik"); window.taslak.secimAyarla(true); });
      await cek(`masa-${w}-${tema === "dark" ? "koyu" : "acik"}-secili`);
      await s.calistir(() => { window.taslak.secimAyarla(false); window.taslak.sagAyarla(false); });
      await cek(`masa-${w}-${tema === "dark" ? "koyu" : "acik"}-sag-kapali`);
      await s.calistir(() => window.taslak.sagAyarla(true));
    }
  }
  // Oynatma: 12 mum ileri, sonra 3 geri; hata yok mu
  await s.calistir(() => { window.taslak.temaAyarla("dark"); window.taslak.durumKur("acik"); });
  const i0 = await s.calistir(() => window.taslak.D.i);
  for (let k = 0; k < 12; k++) await s.ogeyeTikla("#ileri");
  for (let k = 0; k < 3; k++) await s.ogeyeTikla("#geri");
  const i1 = await s.calistir(() => window.taslak.D.i);
  t.esit(i1 - i0, 9, "12 ileri 3 geri");
  await cek("masa-1920-koyu-oynatildi");
  // Dar ekran: sağ sütun kendiliğinden kapalı
  await s.boyut(960, 700); await s.yenile();
  await s.bekleKosul(() => !!window.taslak, { ad: "taslak hazır", sure: 20000 });
  t.dogru(await s.calistir(() => document.querySelector("#masa").classList.contains("sag-kapali")), "dar ekranda sağ sütun kapalı");
  await cek("masa-960-dar");
  t.esit(s.hatalar, [], "sayfada hata yok");
};
