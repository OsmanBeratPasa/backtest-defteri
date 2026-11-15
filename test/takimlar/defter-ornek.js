"use strict";

// Defter takımları ve ölçümleri için örnek veri (takım değildir; adı .test.js ile bitmez). Aynı tohumla hep
// aynı defter: replay'in yazdığı biçimde işlemler (notu "Replay · …"), birkaç elle girilmiş işlem, stratejiler
// (biri arşivde), stratejisiz işlemler ve kapanmış pozisyon çizimleri (giriş/çıkış zamanı için).
// YALNIZCA test tarayıcısının boş deposuna yazılır; gerçek depoya örnek yazılmaz.

function tohumlu(tohum) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ZD_SN = { "15m": 900, "1h": 3600, "4h": 14400, "1D": 86400 };
const FIYAT = { BTCUSDT: [26000, 68000], ETHUSDT: [1600, 3900], SOLUSDT: [18, 190] };

function ornekDefter(adet = 300, tohum = 7) {
  const r = tohumlu(tohum), sec = (l) => l[Math.floor(r() * l.length)];
  const stratejiler = [
    { id: "s-spring", ad: "Wyckoff Spring", kart: "H-004", aciklama: "Range dibinin altına iğne, içeri kapanış", kural: "Giriş: spring mumunun kapanışı.\nStop: iğnenin altı.\nHedef: range tepesi." },
    { id: "s-kirilim", ad: "Kırılım ve geri test", kart: "H-007", aciklama: "" },
    { id: "s-vwap", ad: "VWAP dönüşü", kart: "", aciklama: "Haftalık VWAP'a ilk dokunuş" },
    { id: "s-eski", ad: "Eski deneme", kart: "H-001", aciklama: "", arsiv: true },
  ];
  const islemler = [], cizimler = {};
  const bas = Date.UTC(2023, 0, 2) / 1000, son = Date.UTC(2024, 8, 30) / 1000;
  const zamanlar = Array.from({ length: adet }, () => bas + r() * (son - bas)).sort((a, b) => a - b);
  const kullaniciNotlari = ["Hacim zayıftı, yine de girdim.", "Faz B kısaydı.", "Haber öncesi; bir dahakine bekle.", "Temiz kurulum.", "Stopu erken taşıdım."];
  for (let k = 0; k < adet; k++) {
    const parite = r() < 0.5 ? "BTCUSDT" : r() < 0.65 ? "ETHUSDT" : "SOLUSDT";
    const zd = sec(["15m", "1h", "1h", "4h", "4h", "4h", "1D"]);
    const sure = ZD_SN[zd];
    const girisMumu = Math.floor(zamanlar[k] / sure) * sure;
    const [f0, f1] = FIYAT[parite];
    const giris = Number((f0 + (f1 - f0) * (0.5 + 0.5 * Math.sin(k / 37) * r())).toPrecision(6));
    const yon = r() < 0.58 ? "long" : "short", kat = yon === "long" ? 1 : -1;
    const risk = Number((giris * (0.006 + r() * 0.02)).toPrecision(4));
    const stop = Number((giris - kat * risk).toPrecision(8));
    const plan = sec([1.5, 2, 2, 2.5, 3]);
    const hedef = Number((giris + kat * risk * plan).toPrecision(8));
    // Sonuç: stratejiye göre biraz farklı başarı.
    const s = r() < 0.12 ? null : sec(stratejiler.slice(0, r() < 0.06 ? 4 : 3));
    const p = s?.id === "s-spring" ? 0.46 : s?.id === "s-kirilim" ? 0.36 : 0.4;
    const z = r();
    let neden, cikis;
    if (z < p) { neden = "hedef"; cikis = hedef; }
    else if (z < p + 0.08) { neden = "elle"; cikis = Number((giris + kat * risk * (r() * 1.6 - 0.3)).toPrecision(8)); }
    else if (z < p + 0.15) { neden = "stop"; cikis = giris; } // başa baş (stop girişe taşınmış)
    else { neden = "stop"; cikis = stop; }
    const replay = r() < 0.9;
    const id = `o${k.toString(36)}${Math.floor(r() * 1e6).toString(36)}`;
    const notParca = replay
      ? [`Replay · ${neden === "elle" ? "elle kapatıldı" : neden}`, r() < 0.25 ? "limit emir" : "", neden === "stop" && cikis === giris ? "stop taşındı" : "", r() < 0.2 ? sec(kullaniciNotlari) : ""]
      : [r() < 0.6 ? sec(kullaniciNotlari) : ""];
    const islem = {
      id, olusturma: (girisMumu + sure * (2 + Math.floor(r() * 20))) * 1000, stratejiId: s ? s.id : "", parite, zd,
      tarih: new Date(girisMumu * 1000).toISOString().slice(0, 10), yon, giris, stop, hedef: replay || r() < 0.5 ? hedef : null, cikis,
      link: !replay && r() < 0.5 ? "https://www.tradingview.com/x/ornek/" : "", not: notParca.filter(Boolean).join(" · "),
    };
    islemler.push(islem);
    if (replay) {
      const cikisT = girisMumu + sure * (1 + Math.floor(r() * (zd === "1D" ? 12 : 40)));
      (cizimler[parite] ||= []).push({
        id: "c" + id, tur: yon, durum: "kapali", kilit: true, kilitli: true, zd, stratejiId: islem.stratejiId, girisMumu,
        n: [{ t: girisMumu + sure, p: giris }, { t: cikisT, p: hedef }, { t: cikisT, p: stop }], cikis, cikisT, neden, islemId: id,
      });
    }
  }
  return { defter: { stratejiler, islemler }, cizimler };
}

module.exports = { ornekDefter, tohumlu };
