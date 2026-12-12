"use strict";

// Kör başlangıç (Tur 15): replay rastgele bir mumda başlar ve seans boyunca tarih gizli kalır. Amaç sonradan bilgiyi
// (hindsight) kırmak: "2021 Mayıs çöküşü" olduğunu bilmeden karar vermek. Üst araçlardaki göz düğmesi başlatır; seans
// açıkken aynı düğme seansı bitirip tarihi gösterir. Replay'i Bitir'le kapatmak ya da yeni başlangıç seçmek de bitirir.
//
// Kör seansta gizlenen: zaman ekseninin tarihleri (yalnız gün adı ve saat kalır, ör. "Pzt 14:00"), artı imlecinin
// tarih etiketi, alt şeritteki replay saati, verideki konum çubuğu ve yıllar, Tarihe git kutusu, Oturum'un başlangıç
// tarihi ve işlem satırlarındaki tarih, Olaylar'daki zaman, seans başlamadan önce var olan bütün çizimler (eski
// çizimler "burada daha önce bulundum" diye ele verir; seansta yapılan çizimler görünür). Seans bitince eski çizimler
// geri gelir ve gerçek aralık Olaylar'a yazılır.
// Gizlenmeyen: fiyat ekseni (fiyat seviyesi dönemi ele verebilir; işlem açmak için gerekli) ve geriye kaydırınca
// görünen geçmiş grafik. Kör seansta kapanan işlem deftere `kor: true` ve notunda "kör seans" ile yazılır
// (js/cizim/araclar/pozisyon.js korAcik()'a bakar).
//
// Ortak arayüz: korAcik(), korGizli(c) (js/cizim/cekirdek.js cizimGizliMi'de kullanır), korBaslat(), korBitir().
// Depo: KOR_ANAHTARI → { aktif, basT, sonT, sayi, gizli: [çizim kimlikleri] }; sayfa yenilenince seans sürer.

const KOR_ANAHTARI = "backtest-replay-kor";
const KOR_GERI = 300;   // başlangıcın solunda en az bu kadar mum geçmiş kalsın (göstergeler, yapı)
const KOR_ILERI = 300;  // başlangıcın sağında en az bu kadar açılacak mum kalsın
const KOR_GUNLER = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const KOR_AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const KOR_IKON = '<path d="M2.5 10s2.8-5 7.5-5 7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.3" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M4 16L16 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>';

const korDurum = (() => {
  const k = kayit.oku(KOR_ANAHTARI);
  const d = { aktif: false, basT: null, sonT: null, sayi: 0, gizli: new Set(), rastgele: Math.random };
  if (k?.aktif && Number.isFinite(k.basT)) {
    Object.assign(d, { aktif: true, basT: k.basT, sonT: Number.isFinite(k.sonT) ? k.sonT : k.basT, sayi: k.sayi | 0 });
    if (Array.isArray(k.gizli)) d.gizli = new Set(k.gizli);
  }
  return d;
})();
function korKaydet() {
  const d = korDurum;
  kayit.yaz(KOR_ANAHTARI, d.aktif ? { aktif: true, basT: d.basT, sonT: d.sonT, sayi: d.sayi, gizli: [...d.gizli] } : { aktif: false });
}

const korAcik = () => korDurum.aktif;
const korGizli = (c) => korDurum.aktif && !!c && korDurum.gizli.has(c.id);

// ─── Zaman biçimi ────────────────────────────────────────────────────────────
const korIki = (n) => String(n).padStart(2, "0");
// "Pzt 14:00" (UTC); 1D'de yalnız gün adı. Gün adı ve saat dönemi ele vermez, seans saatleri (Asya/Londra) için gerekir.
// zd: biçimlenen grafiğin zaman dilimi (yan bölmeler kendi dilimini verir; Tur 16), verilmezse ana grafiğinki.
function korSaat(t, zd = durum.zd) {
  const d = new Date(t * 1000), gun = KOR_GUNLER[d.getUTCDay()];
  return ZD[zd] >= 86400 ? gun : `${gun} ${korIki(d.getUTCHours())}:${korIki(d.getUTCMinutes())}`;
}
// Ekseni kalıcı biçimleyici: körken gün + saat; normal modda gün içi dilimlerde ayın gününe gün adı eklenir
// ("Pzt 14", TradingView gibi), öbür işaretler (yıl, ay, saat, 1D+) kütüphanenin kendi biçiminde kalır.
// Tür: 0 yıl, 1 ay, 2 ayın günü, 3 saat, 4 saniyeli saat.
function korEksen(t, tur, zd = durum.zd) {
  if (!Number.isFinite(t)) return null;
  const d = new Date(t * 1000);
  if (korDurum.aktif) return tur >= 3 && ZD[zd] < 86400 ? `${korIki(d.getUTCHours())}:${korIki(d.getUTCMinutes())}` : KOR_GUNLER[d.getUTCDay()];
  if (tur === 2 && ZD[zd] < 86400) return `${KOR_GUNLER[d.getUTCDay()]} ${d.getUTCDate()}`;
  return null;
}

// Artı imlecinin tarih etiketi. Kütüphane bir kez verilen timeFormatter'ı geri almaz (undefined ile birleştirmez); bu
// yüzden biçimleyici kalıcıdır. Normal modda TradingView gibi gün adı + ay + yıl (+ saat): "Pzt 14 Ara 2026 08:00".
function korImlec(t, zd = durum.zd) {
  if (korDurum.aktif) return korSaat(t, zd);
  const d = new Date(t * 1000);
  const tarih = `${KOR_GUNLER[d.getUTCDay()]} ${d.getUTCDate()} ${KOR_AYLAR[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return ZD[zd] >= 86400 ? tarih : `${tarih} ${korIki(d.getUTCHours())}:${korIki(d.getUTCMinutes())}`;
}
grafik.applyOptions({ localization: { timeFormatter: guvenli("kor", (t) => korImlec(t), "") } });

// Tur 16: başka bir grafik (yan bölme) aynı gizlemeyi kullansın diye biçimleyici çifti. zd: o grafiğin zaman dilimi
// ya da onu döndüren işlev (bölmenin dilimi sonradan değişebilir). Biçimleyiciler kalıcıdır; kör açılıp kapanınca
// "kor" olayı yayılır, dinleyen grafik bunları yeniden verir ki kütüphane etiketleri yeniden hesaplasın.
function korBicimleri(zd) {
  const dilim = () => (typeof zd === "function" ? zd() : zd) || durum.zd;
  return {
    eksen: guvenli("kor", (t, tur) => korEksen(t, tur, dilim()), null),
    imlec: guvenli("kor", (t) => korImlec(t, dilim()), ""),
  };
}

// Biçimleyiciler değişmedi ama çıktıları değişti: kütüphane etiketleri yeniden hesaplasın.
function korGrafik() {
  grafik.timeScale().applyOptions({ tickMarkFormatter: guvenli("kor", (t, tur) => korEksen(t, tur), null) });
  olay.yay("kor", korDurum.aktif);
}

function korArayuz() {
  const acik = korDurum.aktif;
  document.body.classList.toggle("kor", acik);
  const b = $("#kor-dugme");
  if (b) {
    b.setAttribute("aria-pressed", String(acik));
    b.dataset.ipucu = acik ? "Kör seansı bitir" : "Kör başlangıç";
    b.dataset.ek = acik ? "Tarihi göster; replay sürer" : "Rastgele bir tarihte başla, tarih gizli";
  }
  korSaatYaz();
}

function korSaatYaz() {
  const el = $("#kor-saat");
  if (el) metinYaz(el, korDurum.aktif && durum.replay && durum.mumlar ? korSaat(durum.mumlar[durum.i][0]) : "");
}

function korYenidenCiz() {
  if (typeof yenidenCiz === "function") guvenli("kor", yenidenCiz)();
}

// ─── Başlatma ve bitirme ─────────────────────────────────────────────────────
// Başlangıç [KOR_GERI, sonAcilabilir − KOR_ILERI] aralığında düzgün dağılımlı rastgele bir mum. Bütün veri seçilebilir;
// geçmiş seansta görülen yer dışlanmaz (gizli çizimler onu ele vermez).
function korAralik() {
  const lo = Math.max(KOR_GERI, REPLAY_EN_AZ_GECMIS), hi = sonAcilabilir() - KOR_ILERI;
  return hi > lo ? { lo, hi } : null;
}

function korBaslat() {
  if (!durum.mumlar) return bildir("Grafik henüz hazır değil.", "warning");
  if (engelVar()) return; // açık işlem ya da bekleyen emir: mesajı engel verir
  const r = korAralik();
  if (!r) return bildir(`${durum.parite} ${durum.zd} kör başlangıç için çok kısa (en az ${KOR_GERI + KOR_ILERI} mum gerekir).`, "warning");
  if (korDurum.aktif) korBitir();
  durdur();
  const j = r.lo + Math.floor(korDurum.rastgele() * (r.hi - r.lo + 1));
  const gizli = new Set(), cz = typeof cizim !== "undefined" ? cizim : null; // çizim modülü yoksa da çalışsın
  for (const liste of Object.values(cz?.depo || {})) if (Array.isArray(liste)) for (const c of liste) if (c?.id != null) gizli.add(c.id);
  if (cz) cz.secili = null;
  // aktif, replayBaslat'ın yaydığı "kurulum"dan önce: dinleyiciler (çizim katmanı, eksen) kör hâli görsün.
  Object.assign(korDurum, { aktif: true, basT: null, sonT: null, sayi: 0, gizli });
  korGrafik();
  korArayuz();
  replayBaslat(j);
  korDurum.basT = oturum.baslangic ?? durum.mumlar[durum.i][0];
  korDurum.sonT = durum.mumlar[durum.i][0];
  korKaydet();
  korArayuz();
  korYenidenCiz();
  bildir(`Kör seans başladı: ${durum.parite} ${durum.zd}, tarih gizli.` +
    (gizli.size ? ` ${gizli.size} eski çizim seans boyunca gizli.` : "") + " Bitirince gerçek tarih Olaylar'a yazılır.", "info");
}

// Seansı bitirir ve gerçek aralığı açıklar. Replay sürer (düğmeyle bitirildiyse); Bitir'den geldiyse replay zaten kapanmıştır.
function korBitir() {
  if (!korDurum.aktif) return;
  const { basT, sonT, sayi } = korDurum;
  Object.assign(korDurum, { aktif: false, basT: null, sonT: null, sayi: 0, gizli: new Set() });
  korKaydet();
  korGrafik();
  korArayuz();
  korYenidenCiz();
  const aralik = `${durum.parite} ${durum.zd} · ${zamanYaz(basT)} → ${zamanYaz(sonT ?? basT)}`;
  const islem = sayi ? `${sayi} işlem` : "işlem yok";
  if (typeof olayEkle === "function") olayEkle({ baslik: "Kör seans bitti", ayrinti: `${aralik} · ${islem}`, uzun: true });
  bildir(`Kör seans bitti. Gerçek aralık: ${aralik} (${islem}).`, "success");
}

// Seansın son açık mumu ve işlem sayısı her mumda (stop/hedef) ve her çizim değişiminde (elle kapatma) tutulur:
// Bitir'de oturum sıfırlandıktan sonra açıklama yine doğru olsun.
function korIzle() {
  if (!korDurum.aktif || !durum.replay || !durum.mumlar) return;
  const t = durum.mumlar[durum.i][0], n = oturum.islemler.length;
  if (t === korDurum.sonT && n === korDurum.sayi) return;
  korDurum.sonT = t;
  korDurum.sayi = n;
  korKaydet();
}

olay.dinle("mum", () => { korIzle(); korSaatYaz(); }, "kor");
olay.dinle("cizim", korIzle, "kor");
// Replay kapandı (Bitir) ya da yeni bir başlangıç seçildi: kör seans biter.
olay.dinle("kurulum", () => {
  if (korDurum.aktif && (!durum.replay || (korDurum.basT != null && oturum.baslangic !== korDurum.basT))) korBitir();
  else { korIzle(); korSaatYaz(); }
}, "kor");

// ─── Arayüz ──────────────────────────────────────────────────────────────────
$("#ust-araclar")?.insertAdjacentHTML("afterbegin",
  `<button type="button" id="kor-dugme" class="d kare" aria-pressed="false" aria-label="Kör başlangıç">` +
  `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${KOR_IKON}</svg></button>`);
$("#anlik-zaman")?.insertAdjacentHTML("afterend", '<span id="kor-saat"></span>');

dinle("#kor-dugme", "click", () => {
  if (!korDurum.aktif) return korBaslat();
  if (confirm("Kör seansı bitirip gerçek tarihi göstermek istiyor musun? Replay kaldığı yerden sürer.")) korBitir();
}, "kor");

// Sayfa yenilendi ve seans sürüyor: ilk kurulumdan önce eksen ve gizleme hazır olsun (tarih bir an bile görünmesin).
korGrafik();
korArayuz();

modulHazir("kor");
