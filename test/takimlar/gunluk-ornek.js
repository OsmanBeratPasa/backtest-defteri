"use strict";

// Günlük takımlarının ve ekran görüntüsü betiğinin ortak örnek verisi. Takım değildir (adı .test.js ile bitmez).
// Veri yalnızca test tarayıcısının geçici profiline yazılır (her koşu yeni profil); gerçek depoya dokunulmaz.

const GUNLUK = { veri: "gunluk.veri", ayar: "gunluk.ayar", bozuk: "gunluk.bozuk", defter: "backtest-defteri-v1" };

const p2 = (n) => String(n).padStart(2, "0");
const gunStr = (t) => `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`;
// Bugünden k gün önce, yerel saat.
function gunOnce(k, saat = "10:00") {
  const t = new Date();
  t.setDate(t.getDate() - k);
  return `${gunStr(t)}T${saat}`;
}

// Tekrarlanabilir rastgele (mulberry32)
function rastgele(tohum) {
  let s = tohum >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const STRATEJILER = [
  { id: "s1", ad: "Wyckoff Spring", kart: "H-004", aciklama: "" },
  { id: "s2", ad: "Range kırılımı", kart: "", aciklama: "" },
];

// ~5 haftalık örnek: 22 kapalı + 2 açık işlem, gün notları, bir haftalık değerlendirme.
function ornekVeri() {
  const r = rastgele(7);
  const PARITE = [["BTCUSDT", 67250, 0.012], ["ETHUSDT", 3480, 0.015], ["SOLUSDT", 168.4, 0.022], ["XAUUSD", 2384.5, 0.006], ["EURUSD", 1.0842, 0.0035]];
  const DUYGU = ["sakin", "sakin", "sakin", "sabirsiz", "korku", "intikam", "asiri-guven", "kararsiz"];
  const HATA = [[], [], [], ["Erken çıkış"], ["FOMO"], ["Stopu oynattım"], ["Erken giriş", "FOMO"], ["Plansız işlem"], ["Fazla risk"], ["Geç giriş"]];
  const SONUC = [2.1, -1, 1.4, -1, 3.2, -0.4, -1, 0.9, 2.6, -1, -1.3, 1.8, -1, 0.05, 2.2, -1, 1.1, -0.6, 4.6, -1, 1.5, -1];
  const islemler = [];
  let k = 0;
  for (let gun = 34; gun >= 0 && k < SONUC.length + 2; gun--) {
    const t = new Date(); t.setDate(t.getDate() - gun);
    const hg = t.getDay();
    if ((hg === 0 || hg === 6) && r() < 0.85) continue;
    if (gun === 2 || gun === 7) continue;   // gün notunda "işlem almadım" yazan günler
    if (r() < 0.12) continue;
    const adet = r() < 0.4 ? 2 : 1;
    for (let a = 0; a < adet && k < SONUC.length + 2; a++, k++) {
      const [parite, fiyat, oyn] = PARITE[Math.floor(r() * PARITE.length)];
      const yon = r() < 0.6 ? "long" : "short";
      const yk = yon === "long" ? 1 : -1;
      const giris = Number((fiyat * (1 + (r() - 0.5) * 0.04)).toPrecision(6));
      const risk1 = Number((giris * oyn * (0.4 + r() * 0.6)).toPrecision(4));
      const stop = Number((giris - yk * risk1).toPrecision(7));
      const planRR = [1.5, 2, 2, 2.5, 3][Math.floor(r() * 5)];
      const hedef = Number((giris + yk * risk1 * planRR).toPrecision(7));
      const acik = k >= SONUC.length;
      const R = acik ? null : SONUC[k];
      const saat = `${p2(9 + Math.floor(r() * 9))}:${p2(Math.floor(r() * 4) * 15)}`;
      const girisZamani = gunOnce(gun, saat);
      const sureDk = 30 + Math.floor(r() * 60 * 30);
      const cikisT = new Date(new Date(girisZamani).getTime() + sureDk * 60000);
      const cikisZamani = acik ? null : `${gunStr(cikisT)}T${p2(cikisT.getHours())}:${p2(cikisT.getMinutes())}`;
      const hesap = r() < 0.55 ? "funded" : "demo";
      const bakiye = hesap === "funded" ? 100000 : 10000;
      const riskTutar = bakiye * (hesap === "funded" ? 0.005 : 0.01);
      const miktar = r() < 0.85 ? Number((riskTutar / risk1).toPrecision(6)) : null;
      const h = HATA[Math.floor(r() * HATA.length)];
      const strateji = r() < 0.45 ? { stratejiId: "s1", stratejiAd: "Wyckoff Spring" } : r() < 0.7 ? { stratejiId: "s2", stratejiAd: "Range kırılımı" } : r() < 0.85 ? { stratejiId: "", stratejiAd: "Haber sonrası" } : { stratejiId: "", stratejiAd: "" };
      islemler.push({
        id: "o" + k, olusturma: Date.now() - (30 - gun) * 1000 + a, guncelleme: Date.now() - 1000,
        girisZamani, parite, yon, giris, stop, hedef, miktar, bakiye: miktar != null ? bakiye : null,
        maliyet: miktar != null ? Number((riskTutar * (0.02 + r() * 0.05)).toFixed(2)) : null,
        cikis: acik ? null : Number((giris + yk * risk1 * (R + (miktar != null ? 0.04 : 0))).toPrecision(8)),
        cikisZamani, ...strateji, zd: ["15m", "1h", "4h", "4h", "1D"][Math.floor(r() * 5)], hesap,
        planNeden: r() < 0.8 ? ["Range dibinde spring, hacim düşük, içeri kapanış.", "Günlük direnç kırıldı, 4h'te geri test tuttu.", "Haber sonrası ilk düzeltme, VWAP üstünde.", "Destek bölgesinde iğne, satıcı yoruldu."][Math.floor(r() * 4)] : "",
        planGecersizlik: r() < 0.7 ? "Spring dibinin altında 4h kapanış." : "",
        ders: !acik && r() < 0.6 ? ["Hedefi beklemek doğruydu; ilk geri çekilmede çıkmak istedim.", "Plan dışı girdim, kural: haber saatinde giriş yok.", "Stopu genişlettim, aynı fikir iki kez bedel ödetti.", "Sabırla bekledim, giriş kalitesi iyiydi."][Math.floor(r() * 4)] : "",
        planaUyum: h.length ? (r() < 0.5 ? "hayir" : "kismen") : r() < 0.9 ? "evet" : null,
        girisKalite: 1 + Math.floor(r() * 5), duygu: DUYGU[Math.floor(r() * DUYGU.length)],
        hatalar: acik ? [] : h, resimler: [],
      });
    }
  }
  const gunNotlari = {
    [gunOnce(0).slice(0, 10)]: { metin: "Asya seansı yatay. BTC 67k altında kabul görmezse long fikri bozulur; bugün sabırlı kalacağım.", guncelleme: Date.now() },
    [gunOnce(2).slice(0, 10)]: { metin: "Bugün işlem almadım: setup oluşmadı, FOMC öncesi oynaklık yüksek. Girmemek de karar.", guncelleme: Date.now() },
    [gunOnce(6).slice(0, 10)]: { metin: "Uykusuzdum, iki işlemde de acele ettim. Yorgunken ekran yok.", guncelleme: Date.now() },
    [gunOnce(13).slice(0, 10)]: { metin: "Haftanın en sakin günü. Plan yazıp bekledim.", guncelleme: Date.now() },
  };
  // Geçen haftanın değerlendirmesi (pazartesisi).
  const t = new Date(); t.setDate(t.getDate() - 7 - ((t.getDay() + 6) % 7));
  const haftalar = { [gunStr(t)]: { enIyi: "Salı günü range içinde giriş yapmadım, kırılımı bekledim.", enPahali: "Cuma FOMO ile girdim, −1,3R.", degisiklik: "Haber saatinden 30 dk önce ve sonra işlem yok.", guncelleme: Date.now() } };
  return { surum: 1, islemler, gunNotlari, haftalar, etiketler: ["Geç giriş"] };
}

const ornekAyar = () => ({ bakiye: { demo: 10000, funded: 100000, gercek: null }, paraBirimi: "USD", sonYedek: Date.now() - 9 * 86400000, sonHesap: "funded", gorunum: "akis" });

// Sayfada sahte bir grafik ekran görüntüsü üretir ve resim deposuna ekler; kimliğini döndürür.
async function ornekResim(s, tohum = 1, en = 1280, boy = 720) {
  return s.calistir(async (tohum, en, boy) => {
    const c = document.createElement("canvas");
    c.width = en; c.height = boy;
    const x = c.getContext("2d");
    x.fillStyle = "#131722"; x.fillRect(0, 0, en, boy);
    x.strokeStyle = "#2a2e39";
    for (let k = 0; k < en; k += 80) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, boy); x.stroke(); }
    for (let k = 0; k < boy; k += 60) { x.beginPath(); x.moveTo(0, k); x.lineTo(en, k); x.stroke(); }
    let fiyat = boy / 2, s = tohum;
    const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let k = 20; k < en - 20; k += 12) {
      const a = fiyat, kap = a + (r() - 0.5) * 40, y = Math.min(a, kap) - r() * 15, d = Math.max(a, kap) + r() * 15;
      x.strokeStyle = x.fillStyle = kap < a ? "#26a69a" : "#ef5350";
      x.beginPath(); x.moveTo(k + 4, y); x.lineTo(k + 4, d); x.stroke();
      x.fillRect(k, Math.min(a, kap), 8, Math.max(2, Math.abs(kap - a)));
      fiyat = Math.max(80, Math.min(boy - 80, kap));
    }
    x.fillStyle = "rgba(41,98,255,.18)"; x.fillRect(en * 0.6, boy * 0.35, en * 0.25, boy * 0.12);
    x.fillStyle = "rgba(242,54,69,.18)"; x.fillRect(en * 0.6, boy * 0.47, en * 0.25, boy * 0.06);
    const blob = await new Promise((coz) => c.toBlob(coz, "image/png"));
    return (await gnResim.ekle(blob)).id;
  }, tohum, en, boy);
}

// Depoyu verilen değerlerle yazar ({ anahtar: değer | null }) ve sayfayı yeniler.
async function depoKur(s, depo) {
  await s.calistir((d) => {
    for (const [a, v] of Object.entries(d)) {
      if (v == null) localStorage.removeItem(a); else localStorage.setItem(a, typeof v === "string" ? v : JSON.stringify(v));
    }
  }, depo);
  await s.yenile();
  await hazir(s);
}
const hazir = (s) => s.bekleKosul(() => typeof gn !== "undefined" && !!document.querySelector("#gn-panel > *"), { ad: "günlük açıldı", sure: 15000 });

module.exports = { GUNLUK, STRATEJILER, gunOnce, ornekVeri, ornekAyar, ornekResim, depoKur, hazir };
