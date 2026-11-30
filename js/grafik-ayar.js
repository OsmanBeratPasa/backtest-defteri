"use strict";

// Grafik özelleştirme (Tur 18): grafiğin boş bir yerine sağ tık "Grafik ayarları" penceresini açar. Arka plan,
// ızgara (renk ya da gizli), yükselen ve düşen mum rengi. Değişiklik anında uygulanır ve hatırlanır; açık ve koyu
// tema için ayrı saklanır (ayar.grafikRenk[tema]). Renkler js/grafik.js renkler()'e katılır; bu yüzden yan bölmeler,
// hacim çubukları ve çizim etiketlerinin zemini de aynı renkleri kullanır. "Varsayılana dön" Masa renklerine döner.
// Sağ tık bir çizimin üstündeyse çizim silinir (eskisi gibi); pencere yalnız boş yerde açılır (js/cizim/fare.js
// "bosSagTik" olayı).

const GA_ALANLAR = [
  { alan: "zemin", ad: "Arka plan", bolum: "Arka plan" },
  { alan: "izgara", ad: "Izgara çizgileri", bolum: "Izgara" },
  { alan: "yukari", ad: "Yükselen mum", bolum: "Mumlar" },
  { alan: "asagi", ad: "Düşen mum" },
];
let gaPencere = null;

function gaOzelYaz(degisiklik) {
  const tema = etkinTema();
  if (!ayar.grafikRenk || typeof ayar.grafikRenk !== "object") ayar.grafikRenk = {};
  const o = { ...(ayar.grafikRenk[tema] || {}), ...degisiklik };
  for (const [k, v] of Object.entries(o)) if (v == null || v === false) delete o[k];
  if (Object.keys(o).length) ayar.grafikRenk[tema] = o; else delete ayar.grafikRenk[tema];
  if (!Object.keys(ayar.grafikRenk).length) delete ayar.grafikRenk;
  ayarKaydet();
  temaUygula();
}

function grafikAyarAc() {
  if (gaPencere?.acik) gaPencere.kapat();
  const r = renkler(), ozel = grafikRenkOzel();
  const satirlar = [], dugmeler = {};
  for (const a of GA_ALANLAR) {
    if (a.bolum) satirlar.push(blOge("div", "bl-bolum", { yazi: a.bolum }));
    const ilk = blHex(ozel[a.alan] || (a.alan === "izgara" ? masaRengi("izgara") : r[a.alan])) || "#808080";
    const d = renkDugmesi({ renk: ilk, baslik: a.ad, degisince: (renk) => gaOzelYaz({ [a.alan]: renk }) });
    d.dataset.ga = a.alan;
    dugmeler[a.alan] = d;
    const ek = [];
    if (a.alan === "izgara") {
      const k = onayKutusu({ deger: !ozel.izgaraGizli, yazi: "Göster", degisince: (v) => gaOzelYaz({ izgaraGizli: !v }) });
      k.dataset.ga = "izgaraGoster";
      ek.push(k);
    }
    satirlar.push(blOge("div", "bl-satir", null, [blOge("span", "bl-etiket", { yazi: a.ad }), ...ek, d]));
  }
  satirlar.push(blOge("p", "bl-not", { yazi: `Açık ve koyu tema için ayrı saklanır (şu an: ${etkinTema() === "dark" ? "koyu" : "açık"}).` }));
  const icerik = blOge("div", "ga-icerik", null, satirlar);
  const sifirla = yaziDugme({ yazi: "Varsayılana dön", tikla: () => {
    if (ayar.grafikRenk) { delete ayar.grafikRenk[etkinTema()]; if (!Object.keys(ayar.grafikRenk).length) delete ayar.grafikRenk; }
    ayarKaydet();
    temaUygula();
    grafikAyarAc();
  } });
  sifirla.dataset.ga = "sifirla";
  const tamam = yaziDugme({ yazi: "Tamam", birincil: true, tikla: () => gaPencere?.kapat() });
  gaPencere = pencere.ac({ baslik: "Grafik ayarları", genislik: 320, icerik, altSol: sifirla, altSag: tamam,
    kapaninca() { gaPencere = null; } });
  gaPencere.el.classList.add("ga-pencere");
  return gaPencere;
}

olay.dinle("bosSagTik", () => grafikAyarAc(), "grafik-ayar");

modulHazir("grafik-ayar");
