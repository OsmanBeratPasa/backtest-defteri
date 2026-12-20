"use strict";

const CIZIM_AYAR_MODUL = "cizim-ayar";
const cizimAyarSatir = (ad, ...ogeler) => blOge("div", "bl-satir cizim-ayar-satir", null, [
  blOge("span", "bl-etiket", { yazi: ad }), ...ogeler,
]);
const cizimAyarKap = () => blOge("div", "cizim-ayar-form");
const cizimAyarSecim = (ad, deger, secenekler, degisince) => secimListesi({
  baslik: ad, deger, secenekler: secenekler.map(([deger, yazi]) => ({ deger, yazi })), degisince,
});

function cizimAyarStil(c, alanlar) {
  const kap = cizimAyarKap(), stil = cizimStili(c);
  const bolumler = new Map([["Çizgi", []]]);
  for (const a of alanlar) {
    if (a.tip === "metin" || a.tip === "hiza") continue;
    const ad = a.ad || (a.tip === "cizgi" ? "Çizgi tipi" : a.tip === "kalinlik" ? "Kalınlık" : "Renk");
    const yaz = (v) => stilYaz(c, { [a.alan]: v });
    let el;
    if (a.tip === "anahtar") el = onayKutusu({ baslik: ad, deger: !!stil[a.alan], degisince: yaz });
    else if (a.tip === "secim") el = cizimAyarSecim(ad, stil[a.alan] ?? a.ilk, a.secenekler, yaz);
    else if (a.tip === "sayi") el = sayiKutusu({ baslik: ad, deger: stil[a.alan] ?? a.min, min: a.min, max: a.max, degisince: (v) => yaz(Math.round(v)) });
    else el = stilKontrolu(c, a, alanlar)?.el;
    if (!el) continue;
    const bolum = a.bolum || (a.tip === "dolgu" ? "Dolgu" : "Çizgi");
    if (!bolumler.has(bolum)) bolumler.set(bolum, []);
    bolumler.get(bolum).push(cizimAyarSatir(ad, el));
  }
  const ad = "Çizgi opaklığı", baslangic = Math.round((stil.saydamlik ?? 1) * 100);
  const yuzde = blOge("span", "cizim-ayar-yuzde", { "aria-hidden": "true", yazi: "%" + baslangic });
  const opaklik = kaydirici({ deger: baslangic, baslik: ad, degisince(v) {
    yuzde.textContent = "%" + v;
    opaklik.setAttribute("aria-valuetext", yuzde.textContent);
    stilYaz(c, { saydamlik: v / 100 });
  } });
  opaklik.setAttribute("aria-valuetext", yuzde.textContent);
  bolumler.get("Çizgi").push(cizimAyarSatir(ad, opaklik, yuzde));
  for (const [baslik, satirlar] of bolumler) {
    if (satirlar.length) kap.append(blOge("h3", "bl-bolum", { yazi: baslik }), ...satirlar);
  }
  return kap;
}

function cizimAyarMetin(c, alan, tur) {
  const kap = cizimAyarKap(), stil = cizimStili(c), yalnizMetin = c.tur === "metin";
  const girdi = blOge(yalnizMetin ? "textarea" : "input", "bl-girdi cizim-ayar-metin", {
    type: yalnizMetin ? null : "text", rows: yalnizMetin ? "3" : null,
    maxlength: yalnizMetin && String(c.metin ?? "").length > 1000 ? null : yalnizMetin ? "1000" : "60",
    "aria-label": "Metin",
  });
  const metin = yalnizMetin ? c.metin : stil[alan.alan];
  girdi.value = typeof metin === "string" ? metin : "";
  girdi.readOnly = cizimKilitliMi(c);
  dinle(girdi, yalnizMetin ? "change" : "input", () => {
    if (cizimKilitliMi(c)) return;
    if (!yalnizMetin) { stilYaz(c, { [alan.alan]: girdi.value }); return; }
    const metin = girdi.value.trim();
    if (!metin) { girdi.value = c.metin; return; }
    if (metin !== c.metin) { c.metin = metin; cizimDegisti(); }
  }, CIZIM_AYAR_MODUL);
  kap.append(cizimAyarSatir("Metin", girdi));
  const vars = (typeof tur.metinVarsayilanlari === "function" ? tur.metinVarsayilanlari(stil) : tur.metinVarsayilanlari) || {};
  const kontroller = [
    ["Metin rengi", renkDugmesi({ baslik: "Metin rengi", renk: stil.metinRenk || vars.renk || stil.renk,
      degisince: (v) => stilYaz(c, { metinRenk: v }) })],
    ["Yazı boyutu", sayiKutusu({ baslik: "Yazı boyutu", deger: stil.metinBoyut ?? vars.boyut ?? 12, min: 10, max: 28,
      degisince: (v) => stilYaz(c, { metinBoyut: Math.round(v) }) })],
    ["Kalın", onayKutusu({ baslik: "Kalın", deger: stil.metinKalin, degisince: (v) => stilYaz(c, { metinKalin: v }) })],
    ["İtalik", onayKutusu({ baslik: "İtalik", deger: stil.metinItalik, degisince: (v) => stilYaz(c, { metinItalik: v }) })],
    ["Yatay hiza", cizimAyarSecim("Yatay hiza", stil.metinHiza ?? vars.hiza ?? "orta",
      [["sol", "Sol"], ["orta", "Orta"], ["sag", "Sağ"]], (v) => stilYaz(c, { metinHiza: v }))],
  ];
  if (tur.metinDikeyHiza !== false) kontroller.push([
    "Dikey hiza", cizimAyarSecim("Dikey hiza", stil.metinDikey ?? vars.dikey ?? (c.tur === "ok-yukari" ? "alt" : "ust"),
      [["ust", "Üst"], ["orta", "Orta"], ["alt", "Alt"]], (v) => stilYaz(c, { metinDikey: v })),
  ]);
  kap.append(...kontroller.map(([ad, el]) => cizimAyarSatir(ad, el)));
  return kap;
}

function cizimAyarKoordinat(c) {
  const kap = cizimAyarKap(), kilitli = cizimKilitliMi(c);
  const kor = typeof korAcik === "function" && korAcik();
  const ondalik = pariteOndalik(durum.parite), adim = fiyatAdimi();
  if (kilitli) kap.append(blOge("p", "bl-not", { yazi: "Koordinatları düzenlemek için çizimin kilidini aç." }));
  const grup = blOge("fieldset", "cizim-ayar-noktalar", { disabled: kilitli ? "" : null });
  for (const [i, n] of c.n.entries()) {
    const ad = String(i + 1) + ". nokta";
    const degistir = (alan, v) => {
      if (cizimKilitliMi(c) || !Number.isFinite(v) || n[alan] === v) return;
      n[alan] = v;
      turCagir(c, "birakinca");
      cizimDegisti();
    };
    const fiyat = sayiKutusu({
      baslik: ad + " fiyatı", deger: Number(n.p.toFixed(ondalik)), adim, genislik: 120, degisince: (v) => degistir("p", v),
    });
    const fiyatGoster = () => {
      const yazi = n.p.toFixed(ondalik);
      fiyat.degerYaz(Number(yazi));
      fiyat.girdi.value = yazi;
    };
    fiyatGoster();
    dinle(fiyat.girdi, "blur", fiyatGoster, CIZIM_AYAR_MODUL);
    grup.append(cizimAyarSatir(ad + " fiyatı", fiyat));
    if (kor) continue;
    const tarih = blOge("input", "bl-girdi cizim-ayar-tarih", {
      type: "datetime-local", step: "1", "aria-label": ad + " tarihi ve saati (UTC)",
    });
    const tarihYaz = () => {
      const d = new Date(n.t * 1000);
      tarih.value = Number.isFinite(d.getTime()) ? d.toISOString().split(".")[0] : "";
    };
    tarihYaz();
    dinle(tarih, "change", () => {
      if (typeof korAcik === "function" && korAcik()) return;
      if (tarih.value && tarih.validity.valid) degistir("t", Date.parse(tarih.value + "Z") / 1000);
      tarihYaz();
    }, CIZIM_AYAR_MODUL);
    grup.append(cizimAyarSatir("Tarih ve saat (UTC)", tarih));
  }
  kap.append(grup);
  return kap;
}

function cizimAyarGorunurluk(c) {
  const kap = blOge("div", "cizim-ayar-zd");
  const sureler = Object.keys(ZD);
  const secili = new Set(cizimZamanListesiGecerli(c.zdGorunur) ? c.zdGorunur : sureler);
  for (const zd of sureler) {
    kap.append(onayKutusu({ yazi: zd, deger: secili.has(zd), degisince: (acik) => {
      if (acik) secili.add(zd); else secili.delete(zd);
      if (secili.size === sureler.length) delete c.zdGorunur;
      else c.zdGorunur = sureler.filter((z) => secili.has(z));
      cizimDegisti();
    } }));
  }
  return kap;
}

function cizimAyarAc(c, ciftTik = false) {
  const tur = cizim.turler[c.tur];
  if (!tur) return;
  if (!cizimGrubuMu(c) || (typeof tur.ayarlar === "function" && (ciftTik || tur.ayarCubukta !== false))) {
    return turCagir(c, "ayarlar");
  }
  const alanlar = stilAlanlariOf(c.tur), metin = alanlar.find((a) => a.tip === "metin");
  const sekmeler = [{ ad: "Stil", icerik: cizimAyarStil(c, alanlar) }];
  if (metin || c.tur === "metin") sekmeler.push({ ad: "Metin", icerik: cizimAyarMetin(c, metin, tur) });
  sekmeler.push({ ad: "Koordinatlar", icerik: cizimAyarKoordinat(c) },
    { ad: "Görünürlük", icerik: cizimAyarGorunurluk(c) });
  let p;
  const korDinleyici = olay.dinle("kor", () => p.kapat(), CIZIM_AYAR_MODUL);
  const kurulumDinleyici = olay.dinle("kurulum", () => p.kapat(), CIZIM_AYAR_MODUL);
  p = pencere.ac({ kapaninca() { korDinleyici(); kurulumDinleyici(); }, baslik: cizimAdi(c), genislik: 420, sekmeler,
    altSag: yaziDugme({ yazi: "Tamam", birincil: true, tikla: () => p.kapat() }),
  });
}

modulHazir("cizim-ayar");
