"use strict";

// Pozisyon ve risk hesaplayıcı (saf hesap modülü: DOM'a, grafiğe, durum'a ve ayar'a dokunmaz).
//
// ─── Formüller ───────────────────────────────────────────────────────────────
// Girdiler: { bakiye, riskYuzde, giris, stop, hedef?, kaldirac?, komisyonYuzde? }
//   yon            = stop < giris ? "long" : "short"
//   riskTutari     = bakiye × (riskYuzde / 100)
//   fiyatMesafesi  = |giris − stop|
//   mesafeYuzde    = (fiyatMesafesi / giris) × 100
//   c              = (komisyonYuzde ?? 0) / 100       (tek yön komisyon oranı; verilmezse komisyonsuz)
//
// Miktar: stopta kapanan işlemin bütün zararı (fiyat + giriş komisyonu + stop fiyatından çıkış komisyonu)
// riskTutari'na eşit olsun:
//   komisyonTutari = miktar × c × (giris + stop)        (stopta: giriş ve çıkış komisyonu)
//   riskTutari     = fiyatMesafesi × miktar + komisyonTutari
//                  = miktar × (fiyatMesafesi + c × (giris + stop))
//   miktar         = riskTutari / (fiyatMesafesi + c × (giris + stop))
//   pozisyonDegeri = miktar × giris
//   gerekenTeminat = kaldirac varsa pozisyonDegeri / kaldirac, yoksa null
//   hedefKazanc    = hedef varsa (|hedef − giris| − c × (giris + hedef)) × miktar, yoksa null  (hedefte, komisyon düşülmüş)
//
// R: Defter'le (ortak.js hesapla) aynı tanım. 1R = yalnızca fiyat mesafesi (× miktar); maliyet ayrı:
//   rr       = hedef varsa |hedef − giris| / fiyatMesafesi, yoksa null       (brüt, Defter'in planRR'si)
//   maliyetR = 2 × c × giris / fiyatMesafesi                                  (Defter: MALIYET × giris ÷ 1R; 2c = gidiş-dönüş)
//   netRR    = hedef varsa rr − maliyetR, yoksa null                          (Defter'in hedefte kapanan işlemdeki net R'si)
// Komisyon %'si ortak.js'teki MALIYET'in yarısıyken (RISK_KOMISYON_VARSAYILAN) netRR Defter'in net R'siyle birebir aynıdır.
//
// Uyarı (hata değil, sonuç yine hesaplanır): kaldıraç yoksa pozisyon değeri bakiyeyi aşıyorsa, kaldıraç varsa
// gereken teminat bakiyeyi aşıyorsa `uyari` metni; yoksa null.

// Hesaplayıcının varsayılan tek yön komisyonu (%): projenin gidiş-dönüş maliyetinin (ortak.js MALIYET, şu an 0) yarısı.
const RISK_KOMISYON_VARSAYILAN = ((typeof MALIYET === "number" ? MALIYET : 0) / 2) * 100;

function riskHata(mesaj) {
  return { hata: mesaj };
}

function riskSayiMi(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function riskHesapla(girdi) {
  if (!girdi || typeof girdi !== "object") return riskHata("Geçersiz girdi.");

  const { bakiye, riskYuzde, giris, stop, hedef, kaldirac, komisyonYuzde } = girdi;

  if (!riskSayiMi(bakiye) || bakiye <= 0) return riskHata("Bakiye sıfırdan büyük olmalı.");
  if (!riskSayiMi(riskYuzde) || riskYuzde <= 0) return riskHata("Risk yüzdesi sıfırdan büyük olmalı.");
  if (riskYuzde > 100) return riskHata("Risk yüzdesi %100'den büyük olamaz.");
  if (!riskSayiMi(giris) || giris <= 0) return riskHata("Giriş fiyatı sıfırdan büyük olmalı.");
  if (!riskSayiMi(stop) || stop <= 0) return riskHata("Stop fiyatı sıfırdan büyük olmalı.");
  if (stop === giris) return riskHata("Stop fiyatı giriş fiyatıyla aynı olamaz.");

  const yon = stop < giris ? "long" : "short";

  const hedefVar = hedef != null && hedef !== "";
  if (hedefVar) {
    if (!riskSayiMi(hedef) || hedef <= 0) return riskHata("Hedef fiyatı sıfırdan büyük olmalı.");
    if (hedef === giris) return riskHata("Hedef fiyatı giriş fiyatıyla aynı olamaz.");
    if ((yon === "long" && hedef < giris) || (yon === "short" && hedef > giris)) {
      return riskHata("Hedef, stopla aynı tarafta olamaz.");
    }
  }

  const kaldiracVar = kaldirac != null && kaldirac !== "";
  if (kaldiracVar && (!riskSayiMi(kaldirac) || kaldirac < 1)) {
    return riskHata("Kaldıraç en az 1 olmalı.");
  }

  const komisyonVar = komisyonYuzde != null && komisyonYuzde !== "";
  if (komisyonVar) {
    if (!riskSayiMi(komisyonYuzde) || komisyonYuzde < 0) {
      return riskHata("Komisyon yüzdesi sıfır veya daha büyük olmalı.");
    }
    if (komisyonYuzde >= 100) {
      return riskHata("Komisyon yüzdesi %100'den küçük olmalı.");
    }
  }

  const riskTutari = bakiye * (riskYuzde / 100);
  const fiyatMesafesi = Math.abs(giris - stop);
  const mesafeYuzde = (fiyatMesafesi / giris) * 100;
  const komisyonOrani = (komisyonVar ? komisyonYuzde : 0) / 100;

  // riskTutari = miktar * (fiyatMesafesi + komisyonOrani * (giris + stop))
  const stopKomisyonu = komisyonOrani * (giris + stop);
  const miktar = riskTutari / (fiyatMesafesi + stopKomisyonu);
  const pozisyonDegeri = miktar * giris;
  const komisyonTutari = miktar * stopKomisyonu;
  const gerekenTeminat = kaldiracVar ? pozisyonDegeri / kaldirac : null;
  const hedefMesafesi = hedefVar ? Math.abs(hedef - giris) : null;
  const hedefKazanc = hedefVar ? (hedefMesafesi - komisyonOrani * (giris + hedef)) * miktar : null;
  const rr = hedefVar ? hedefMesafesi / fiyatMesafesi : null;
  const maliyetR = (2 * komisyonOrani * giris) / fiyatMesafesi;
  const netRR = hedefVar ? rr - maliyetR : null;

  let uyari = null;
  if (!kaldiracVar && pozisyonDegeri > bakiye) {
    uyari = "Pozisyon değeri bakiyeyi aşıyor: kaldıraçsız bu miktar alınamaz.";
  } else if (kaldiracVar && gerekenTeminat > bakiye) {
    uyari = "Gereken teminat bakiyeyi aşıyor: kaldıracı artır ya da riski azalt.";
  }

  return {
    yon,
    riskTutari,
    fiyatMesafesi,
    mesafeYuzde,
    miktar,
    pozisyonDegeri,
    gerekenTeminat,
    rr,
    maliyetR,
    netRR,
    hedefKazanc,
    komisyonTutari,
    uyari,
  };
}

modulHazir("risk-hesap");
