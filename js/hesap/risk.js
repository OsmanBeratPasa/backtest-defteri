"use strict";

// Pozisyon ve risk hesaplayıcı (saf hesap modülü: DOM'a, grafiğe, durum'a ve ayar'a dokunmaz).
//
// ─── Formüller ───────────────────────────────────────────────────────────────
// Girdiler: { bakiye, riskYuzde, giris, stop, hedef?, kaldirac?, komisyonYuzde? }
//   yon            = stop < giris ? "long" : "short"
//   riskTutari     = bakiye × (riskYuzde / 100)
//   fiyatMesafesi  = |giris − stop|
//   mesafeYuzde    = (fiyatMesafesi / giris) × 100
//   c              = (komisyonYuzde ?? 0) / 100       (tek yön komisyon oranı)
//
// Komisyon giriş ve çıkış için (pozisyon değeri × 2 × c) hesaplanıp toplam riske dahil edilir:
//   komisyonTutari = miktar × giris × 2 × c
//   riskTutari     = fiyatMesafesi × miktar + komisyonTutari
//                  = miktar × (fiyatMesafesi + 2 × giris × c)
//   miktar         = riskTutari / (fiyatMesafesi + 2 × giris × c)
//   pozisyonDegeri = miktar × giris
//   gerekenTeminat = kaldirac varsa pozisyonDegeri / kaldirac, yoksa null
//   hedefKazanc    = hedef varsa |hedef − giris| × miktar − komisyonTutari, yoksa null
//   rr             = hedef varsa hedefKazanc / riskTutari, yoksa null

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

  // riskTutari = miktar * (fiyatMesafesi + 2 * giris * komisyonOrani)
  const miktar = riskTutari / (fiyatMesafesi + 2 * giris * komisyonOrani);
  const pozisyonDegeri = miktar * giris;
  const komisyonTutari = pozisyonDegeri * 2 * komisyonOrani;
  const gerekenTeminat = kaldiracVar ? pozisyonDegeri / kaldirac : null;
  const hedefKazanc = hedefVar ? Math.abs(hedef - giris) * miktar - komisyonTutari : null;
  const rr = hedefVar ? hedefKazanc / riskTutari : null;

  return {
    yon,
    riskTutari,
    fiyatMesafesi,
    mesafeYuzde,
    miktar,
    pozisyonDegeri,
    gerekenTeminat,
    rr,
    hedefKazanc,
    komisyonTutari,
  };
}

modulHazir("risk-hesap");
