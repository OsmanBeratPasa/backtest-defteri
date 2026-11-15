"use strict";

// Yedek. Tarayıcı deposu kırılgandır ("site verilerini temizle" hepsini siler); yedek bunun için var.
//   JSON: { uygulama: "gunluk", surum, tarih, veri, ayar: { bakiye, paraBirimi }, resimler: [{ id, tur, veri, kucuk, en, boy }] }
//         resimler base64 data: adresi olarak dosyanın içindedir; dosya tek başına yeter.
//   CSV:  yalnızca işlemler, hesaplanan alanlarla (Excel'de açmak için; geri yüklenmez).
// İçe aktarmanın iki yolu: birleştir (aynı kimlikte daha yeni güncellenen kalır) ya da değiştir (mevcut her şey
// gider). İkisinde de önce özet gösterilir (js/gunluk/panel.js), onaydan sonra uygulanır.

async function gnYedekHazirla() {
  let resimler = [];
  try {
    const hepsi = (await gnResim.hepsi()) || [];
    for (const r of hepsi) {
      resimler.push({ id: r.id, tur: r.tur, veri: await gnBlobDataUrl(r.blob), kucuk: r.kucuk, en: r.en, boy: r.boy, eklenme: r.eklenme });
    }
  } catch (e) {
    resimler = [];
    bildir("Resimler yedeğe eklenemedi: " + e.message, "warning");
  }
  return {
    uygulama: "gunluk", surum: GN_SURUM, tarih: new Date().toISOString(),
    veri: gnDepo.veri,
    ayar: { bakiye: gnDepo.ayar.bakiye, paraBirimi: gnDepo.ayar.paraBirimi },
    resimler,
  };
}

function gnIndir(dosyaAdi, icerik, tur) {
  const url = URL.createObjectURL(new Blob([icerik], { type: tur }));
  const a = document.createElement("a");
  a.href = url;
  a.download = dosyaAdi;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(guvenli("gunluk-yedek", () => URL.revokeObjectURL(url)), 5000);
}

async function gnYedekIndir() {
  const y = await gnYedekHazirla();
  gnIndir(`gunluk-yedek-${gnBugun()}.json`, JSON.stringify(y), "application/json");
  gnDepo.ayarYaz({ sonYedek: Date.now() });
  bildir(`Yedek indirildi: ${y.veri.islemler.length} işlem, ${y.resimler.length} resim.`);
  olay.yay("gn:yedek");
}

function gnCsvIndir(islemler = gnDepo.veri.islemler) {
  gnIndir(`gunluk-islemler-${gnBugun()}.csv`, "﻿" + gnCsv(islemler, gnStratejiAdi), "text/csv;charset=utf-8");
  bildir(`${islemler.length} işlem CSV olarak indirildi.`);
}

// Dosyayı okur ve doğrular; uygulamaz. { cozum, ozet } ya da Error.
async function gnYedekOku(dosya) {
  let nesne;
  try { nesne = JSON.parse(await dosya.text()); } catch { throw new Error("Dosya okunamadı: JSON değil ya da bozuk."); }
  const cozum = gnYedekCoz(nesne);
  return { cozum, ozet: gnYedekOzeti(cozum) };
}

function gnYedekOzeti(cozum) {
  const mevcutId = new Set(gnDepo.veri.islemler.map((i) => i.id));
  return {
    tarih: cozum.tarih,
    islem: cozum.veri.islemler.length,
    not: Object.keys(cozum.veri.gunNotlari).length,
    hafta: Object.keys(cozum.veri.haftalar).length,
    resim: cozum.resimler.length,
    bozuk: cozum.bozuk.length,
    cakisan: cozum.veri.islemler.filter((i) => mevcutId.has(i.id)).length,
    mevcutIslem: gnDepo.veri.islemler.length,
    mevcutNot: Object.keys(gnDepo.veri.gunNotlari).length,
    birlesik: gnBirlestir(gnDepo.veri, cozum.veri).ozet,
  };
}

// kip: "birlestir" | "degistir". Dönüş: { islem, resim } (sonuçtaki işlem sayısı, yazılan resim sayısı).
async function gnYedekUygula(cozum, kip) {
  if (gnDepo.salt) throw new Error("Günlük salt okunur açık; içe aktarılamaz.");
  const once = gnDepo.veri;
  gnDepo.veri = kip === "degistir" ? cozum.veri : gnBirlestir(gnDepo.veri, cozum.veri).veri;
  if (!gnDepo.kaydet()) { gnDepo.veri = once; throw new Error("Kaydedilemedi: tarayıcı deposu dolu ya da kapalı."); }
  // Bakiye: değiştirmede yedektekiler alınır; birleştirmede yalnızca boş olanlar doldurulur.
  const yb = gnAyarDuzelt(cozum.ayar);
  const b = { ...gnDepo.ayar.bakiye };
  for (const h of GN_HESAPLAR) if (kip === "degistir" ? yb.bakiye[h] != null : b[h] == null) b[h] = yb.bakiye[h] ?? b[h];
  gnDepo.ayarYaz({ bakiye: b, ...(kip === "degistir" && cozum.ayar.paraBirimi ? { paraBirimi: yb.paraBirimi } : {}) });
  let resim = 0;
  try {
    if (kip === "degistir") await gnResim.temizle();
    resim = await gnResim.yedektenYaz(cozum.resimler);
  } catch (e) {
    bildir("Kayıtlar yüklendi ama resimler yazılamadı: " + e.message, "warning");
  }
  olay.yay("gn:veri");
  return { islem: gnDepo.veri.islemler.length, resim };
}

modulHazir("gunluk-yedek");
