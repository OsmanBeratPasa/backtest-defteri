"use strict";

// Pozisyon / risk hesaplayıcı arayüzü: sağ sütunda kendi bölümü (#risk, Emir'in altında), simge şeridinde "Risk"
// simgesi (Emir'in altında) ve üst çubuktaki #ust-araclar kabında aç/kapa düğmesi. Hesaplama js/hesap/risk.js'tedir.
//
// Bölüm bir pencere (js/bilesen/pencere.js) değildir, bilerek: replay sürerken açık kalır. Açıkken sayfanın
// kısayolları (→, Boşluk, R, araç harfleri) çalışır (yalnızca bir alana yazılırken tuş alanındır; Esc alandan çıkar),
// grafiğe tık grafiğe gider, Emir / Oturum / Olaylar görünür kalır. Giriş alanı elle değiştirilmedikçe son fiyatı
// (durum.i'deki mumun kapanışı) izler: her yeni mumda ve veri baştan kurulunca yazılır; "son fiyat" düğmesi yeniden
// izletir. Açık/kapalı durumu ve alanların değerleri ayar.risk'te. Üst düzey adların tamamı rk / RK_ öneki taşır.

const RK_MODUL = "risk-panel";
const RK_VARSAYILAN = {
  bakiye: 1000,
  riskYuzde: 1,
  kaldirac: null,
  // Projenin ortak maliyet modelinden (ortak.js MALIYET, gidiş-dönüş) türetilir: tek yön = yarısı.
  komisyonYuzde: typeof RISK_KOMISYON_VARSAYILAN === "number" ? RISK_KOMISYON_VARSAYILAN : 0.5,
};
const RK_IKON =
  '<svg viewBox="0 0 20 20" aria-hidden="true">' +
  '<rect x="4" y="2.5" width="12" height="15" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
  '<rect x="6.5" y="5" width="7" height="3" rx="0.6" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
  '<path d="M7 11h1.5M11.5 11H13M7 14h1.5M11.5 14H13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
  "</svg>";
const RK_SON_FIYAT_IKON =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 10a5.5 5.5 0 1 1-1.6-3.9M15.5 4v3.2h-3.2" fill="none" ' +
  'stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const RK_KAPAT_IKON =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

const RK_GIRDI_BICIM = new Intl.NumberFormat("tr-TR", { useGrouping: false, maximumFractionDigits: 8 });
const RK_YUZDE_BICIM = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const RK_MIKTAR_BICIM = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 6 });

// Bölümün öğeleri ve durumu (rkKur doldurur). girisElle: kullanıcı giriş alanına yazdı, son fiyat izlenmiyor.
const rk = { bolum: null, dugme: null, simge: null, girdiler: null, guncelle: null, girisElle: false };

function rkGirdiBicimle(v) {
  return typeof v === "number" && Number.isFinite(v) ? RK_GIRDI_BICIM.format(v) : "";
}

function rkTutarBicimle(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—";
  return (v < 0 ? "−" : "") + fiyatBicimle(Math.abs(v));
}

function rkRrBicimle(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—";
  return (v < 0 ? "−" : "") + R_BICIMI.format(Math.abs(v)) + "R";
}

function rkMiktarBicimle(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return "—";
  const coin = (durum.parite || "").replace(/USDT$/i, "");
  return RK_MIKTAR_BICIM.format(v) + (coin ? " " + coin : "");
}

function rkAyarOku() {
  const ham = ayar && typeof ayar.risk === "object" && ayar.risk ? ayar.risk : {};
  const bakiye = typeof ham.bakiye === "number" && Number.isFinite(ham.bakiye) && ham.bakiye > 0 ? ham.bakiye : RK_VARSAYILAN.bakiye;
  const riskYuzde =
    typeof ham.riskYuzde === "number" && Number.isFinite(ham.riskYuzde) && ham.riskYuzde > 0 && ham.riskYuzde <= 100
      ? ham.riskYuzde
      : RK_VARSAYILAN.riskYuzde;
  const kaldirac =
    ham.kaldirac === null ? null : typeof ham.kaldirac === "number" && Number.isFinite(ham.kaldirac) && ham.kaldirac >= 1 ? ham.kaldirac : RK_VARSAYILAN.kaldirac;
  const komisyonYuzde =
    typeof ham.komisyonYuzde === "number" && Number.isFinite(ham.komisyonYuzde) && ham.komisyonYuzde >= 0 && ham.komisyonYuzde < 100
      ? ham.komisyonYuzde
      : RK_VARSAYILAN.komisyonYuzde;
  return { bakiye, riskYuzde, kaldirac, komisyonYuzde, acik: ham.acik === true };
}

function rkAyarYaz(degisiklik) {
  ayar.risk = { ...rkAyarOku(), ...degisiklik };
  ayarKaydet();
}

// Son fiyat: replay'de açılmış son mumun (durum.i) kapanışı; durum.i'den sonrasına asla bakmaz.
function rkSonFiyat() {
  const m = durum.mumlar;
  if (!m || !m.length || !(durum.i >= 0)) return null;
  return m[Math.min(durum.i, m.length - 1)]?.[4] ?? null;
}

function rkAlanOku(girdi, istegeBagli) {
  const metin = girdi.value.trim();
  if (!metin) return istegeBagli ? { bos: true, deger: null } : { bos: true, deger: NaN };
  return { bos: false, deger: sayiOku(metin) };
}

function rkGirisYaz() {
  const p = rkSonFiyat();
  if (p != null) rk.girdiler.giris.value = rkGirdiBicimle(p);
}

function rkSatir(etiket, cikti, ek = {}) {
  return blOge("div", "rk-satir", ek.satir ? { "data-rk-satir": ek.satir, hidden: true } : null, [
    blOge("span", null, { yazi: etiket, "data-ipucu": ek.ipucu || null }),
    blOge("b", "rk-deger sayi", { "data-rk-cikti": cikti }),
  ]);
}

function rkKur() {
  const sag = $("#sag");
  if (!sag) return false;
  const kayitli = rkAyarOku();
  const alan = (ad, etiket, ek = {}) => {
    const k = blOge("label", "rk-alan", { "data-rk-alan": ad }, [
      blOge("span", "rk-etiket-satir", null, [blOge("span", "rk-etiket", { yazi: etiket }), ek.dugme || null]),
      blOge("input", "rk-girdi", {
        type: "text",
        inputmode: "decimal",
        autocomplete: "off",
        spellcheck: "false",
        "data-rk": ad,
        "aria-label": etiket,
        placeholder: ek.yerTutucu || null,
        "data-ipucu": ek.ipucu || null,
      }),
    ]);
    const g = k.querySelector("input");
    if (ek.deger != null) g.value = rkGirdiBicimle(ek.deger);
    return k;
  };

  const sonFiyatDugme = blOge("button", "rk-son-fiyat", {
    type: "button",
    "data-rk-son-fiyat": true,
    "aria-label": "Son fiyatı yaz",
    "data-ipucu": "Son fiyat",
    "data-ek": "Girişe son mumun kapanışını yazar; elle değiştirene kadar her yeni mumda güncellenir",
    html: RK_SON_FIYAT_IKON,
  });

  const tablo = blOge("div", "rk-sonuc", { "data-rk-tablo": true, hidden: true }, [
    blOge("div", "rk-ozet", null, [
      blOge("span", "rk-yon", { "data-rk-cikti": "yon" }),
      blOge("strong", "rk-miktar sayi", { "data-rk-cikti": "miktar" }),
    ]),
    blOge("p", "rk-uyari", { "data-rk-uyari": true, role: "status", hidden: true }),
    rkSatir("Pozisyon değeri", "pozisyonDegeri"),
    rkSatir("Risk tutarı", "riskTutari"),
    rkSatir("Stop mesafesi", "mesafe"),
    rkSatir("Komisyon (stopta, giriş + çıkış)", "komisyonTutari"),
    rkSatir("Gereken teminat", "gerekenTeminat", { satir: "gerekenTeminat" }),
    rkSatir("Hedef kazanç (net)", "hedefKazanc", { satir: "hedefKazanc" }),
    rkSatir("Risk / ödül", "rr", { satir: "rr", ipucu: "1R = giriş ile stop arasındaki fiyat mesafesi (Defter'le aynı)" }),
    rkSatir("Maliyet", "maliyetR", { ipucu: "Gidiş-dönüş komisyonun R karşılığı: 2 × komisyon × giriş ÷ 1R" }),
    rkSatir("Net risk / ödül", "netRR", { satir: "netRR", ipucu: "Risk / ödül − maliyet: hedefte kapanınca Defter'deki net R" }),
  ]);

  const mesajEl = blOge("p", "rk-mesaj", { "data-rk-hata": true, "aria-live": "polite" });

  const icerik = blOge("div", "rk-panel", null, [
    blOge("div", "rk-iki", null, [
      alan("bakiye", "Bakiye", { deger: kayitli.bakiye }),
      alan("riskYuzde", "Risk (%)", { deger: kayitli.riskYuzde }),
    ]),
    blOge("div", "rk-iki", null, [
      alan("kaldirac", "Kaldıraç", { deger: kayitli.kaldirac, yerTutucu: "Yok" }),
      alan("komisyonYuzde", "Komisyon (%)", {
        deger: kayitli.komisyonYuzde,
        ipucu: "Tek yön komisyon yüzdesi; giriş ve çıkışta ayrı ayrı uygulanır",
      }),
    ]),
    blOge("div", "rk-uc", null, [
      alan("giris", "Giriş", { deger: rkSonFiyat(), dugme: sonFiyatDugme }),
      alan("stop", "Stop"),
      alan("hedef", "Hedef", { yerTutucu: "—" }),
    ]),
    blOge("div", "rk-ayrac"),
    mesajEl,
    tablo,
  ]);

  const kapat = blOge("button", "d kare rk-kapat", {
    type: "button", "aria-label": "Hesaplayıcıyı kapat", "data-ipucu": "Hesaplayıcıyı kapat", html: RK_KAPAT_IKON,
  });
  const bolum = blOge("section", "bolum risk", { id: "risk", "aria-labelledby": "risk-bas", hidden: true }, [
    blOge("div", "bolum-bas", null, [blOge("h2", null, { id: "risk-bas", yazi: "Pozisyon / risk" }), kapat]),
    icerik,
  ]);
  const emir = $("#emir");
  if (emir && emir.parentElement === sag) emir.after(bolum); else sag.prepend(bolum);

  const girdiler = Object.fromEntries([...icerik.querySelectorAll("[data-rk]")].map((g) => [g.dataset.rk, g]));
  const ciktilar = Object.fromEntries([...icerik.querySelectorAll("[data-rk-cikti]")].map((e) => [e.dataset.rkCikti, e]));
  const satirlar = Object.fromEntries([...icerik.querySelectorAll("[data-rk-satir]")].map((e) => [e.dataset.rkSatir, e]));
  const uyariEl = icerik.querySelector("[data-rk-uyari]");

  const isaret = (el, v) => { el.dataset.isaret = v > 0 ? "arti" : v < 0 ? "eksi" : ""; };

  function guncelle(kaydet) {
    const bakiye = rkAlanOku(girdiler.bakiye, false);
    const riskYuzde = rkAlanOku(girdiler.riskYuzde, false);
    const giris = rkAlanOku(girdiler.giris, false);
    const stop = rkAlanOku(girdiler.stop, false);
    const hedef = rkAlanOku(girdiler.hedef, true);
    const kaldirac = rkAlanOku(girdiler.kaldirac, true);
    const komisyonYuzde = rkAlanOku(girdiler.komisyonYuzde, true);

    if (kaydet) {
      const deg = {};
      if (Number.isFinite(bakiye.deger) && bakiye.deger > 0) deg.bakiye = bakiye.deger;
      if (Number.isFinite(riskYuzde.deger) && riskYuzde.deger > 0 && riskYuzde.deger <= 100) deg.riskYuzde = riskYuzde.deger;
      if (kaldirac.bos) deg.kaldirac = null;
      else if (Number.isFinite(kaldirac.deger) && kaldirac.deger >= 1) deg.kaldirac = kaldirac.deger;
      if (komisyonYuzde.bos) deg.komisyonYuzde = 0;
      else if (Number.isFinite(komisyonYuzde.deger) && komisyonYuzde.deger >= 0 && komisyonYuzde.deger < 100) {
        deg.komisyonYuzde = komisyonYuzde.deger;
      }
      if (Object.keys(deg).length) rkAyarYaz(deg);
    }

    if (giris.bos || stop.bos) {
      tablo.hidden = true;
      mesajEl.hidden = false;
      mesajEl.className = "rk-mesaj rk-ipucu";
      mesajEl.textContent = "Hesaplamak için giriş ve stop fiyatını gir.";
      return;
    }

    const sonuc = riskHesapla({
      bakiye: bakiye.deger,
      riskYuzde: riskYuzde.deger,
      giris: giris.deger,
      stop: stop.deger,
      hedef: hedef.bos ? undefined : hedef.deger,
      kaldirac: kaldirac.bos ? undefined : kaldirac.deger,
      komisyonYuzde: komisyonYuzde.bos ? 0 : komisyonYuzde.deger,
    });

    if (sonuc.hata) {
      tablo.hidden = true;
      mesajEl.hidden = false;
      mesajEl.className = "rk-mesaj rk-hata";
      mesajEl.textContent = sonuc.hata;
      return;
    }

    mesajEl.hidden = true;
    tablo.hidden = false;
    ciktilar.yon.textContent = sonuc.yon === "long" ? "Long" : "Short";
    ciktilar.yon.dataset.yon = sonuc.yon;
    ciktilar.miktar.textContent = rkMiktarBicimle(sonuc.miktar);
    uyariEl.hidden = !sonuc.uyari;
    uyariEl.textContent = sonuc.uyari || "";
    ciktilar.pozisyonDegeri.textContent = rkTutarBicimle(sonuc.pozisyonDegeri);
    ciktilar.riskTutari.textContent = rkTutarBicimle(sonuc.riskTutari);
    ciktilar.mesafe.textContent = `${rkTutarBicimle(sonuc.fiyatMesafesi)} (%${RK_YUZDE_BICIM.format(sonuc.mesafeYuzde)})`;
    ciktilar.komisyonTutari.textContent = rkTutarBicimle(sonuc.komisyonTutari);
    ciktilar.maliyetR.textContent = rkRrBicimle(sonuc.maliyetR);

    satirlar.gerekenTeminat.hidden = sonuc.gerekenTeminat == null;
    if (sonuc.gerekenTeminat != null) ciktilar.gerekenTeminat.textContent = rkTutarBicimle(sonuc.gerekenTeminat);

    const hedefVar = sonuc.hedefKazanc != null;
    for (const ad of ["hedefKazanc", "rr", "netRR"]) satirlar[ad].hidden = !hedefVar;
    if (hedefVar) {
      ciktilar.hedefKazanc.textContent = rkTutarBicimle(sonuc.hedefKazanc);
      isaret(ciktilar.hedefKazanc, sonuc.hedefKazanc);
      ciktilar.rr.textContent = rkRrBicimle(sonuc.rr);
      ciktilar.netRR.textContent = rkRrBicimle(sonuc.netRR);
      isaret(ciktilar.netRR, sonuc.netRR);
    }
  }

  for (const g of Object.values(girdiler)) {
    dinle(g, "input", () => { if (g === girdiler.giris) rk.girisElle = true; guncelle(true); }, RK_MODUL);
  }
  // Esc alandan çıkar: odak bırakılınca sayfanın kısayolları yeniden çalışır.
  dinle(bolum, "keydown", (e) => { if (e.key === "Escape" && e.target.matches?.("input")) e.target.blur(); }, RK_MODUL);
  dinle(sonFiyatDugme, "click", () => { rk.girisElle = false; rkGirisYaz(); guncelle(false); }, RK_MODUL);
  dinle(kapat, "click", () => rkGoster(false), RK_MODUL);

  Object.assign(rk, { bolum, girdiler, guncelle });
  guncelle(false);
  return true;
}

// Bölümü gösterir ya da gizler; tercih ayar.risk.acik'e yazılır. sec: simge şeridinde Risk seçilir, sütun kapalıysa
// açılır ve bölüme kaydırılır (js/arayuz.js simgeSeritSec). odak: stop alanına odaklanır.
function rkGoster(acik, { sec = true, odak = false } = {}) {
  if (!rk.bolum) return;
  rk.bolum.hidden = !acik;
  if (rkAyarOku().acik !== acik) rkAyarYaz({ acik });
  rk.dugme?.setAttribute("aria-pressed", String(acik));
  if (acik) {
    if (!rk.girisElle) rkGirisYaz();
    rk.guncelle(false);
    if (sec && typeof simgeSeritSec === "function") simgeSeritSec("risk");
    if (odak) rk.girdiler.stop.focus({ preventScroll: true });
  } else {
    if (rk.bolum.contains(document.activeElement)) document.activeElement.blur();
    if (typeof simgeSeritYaz === "function") simgeSeritYaz();
  }
}

// Son fiyatı izleme: yeni mum ve veri kurulumu (parite/zaman dilimi, geri, replay başı/sonu).
function rkFiyatIzle() {
  if (!rk.bolum || rk.girisElle) return;
  rkGirisYaz();
  if (!rk.bolum.hidden) rk.guncelle(false);
}

(function rkBaslat() {
  if (typeof blOge !== "function" || typeof riskHesapla !== "function") {
    bildir("Pozisyon / risk hesaplayıcı kurulamadı: bileşenler yüklenmemiş.", "warning");
    return;
  }
  if (!rkKur()) return;

  // Simge şeridi: Emir'in altına "Risk". Bölüm gizliyse önce gösterilir; seçme/kaydırma/kapatma js/arayuz.js'te
  // (şeridin kendi dinleyicisi bu düğmeninkinden sonra çalışır).
  const emirSimge = document.querySelector('#simge-serit [data-bolum="emir"]');
  if (emirSimge) {
    emirSimge.insertAdjacentHTML(
      "afterend",
      `<button type="button" class="d kare" data-bolum="risk" aria-controls="sag" aria-pressed="false" data-ipucu="Risk" data-ek="Pozisyon / risk hesaplayıcı" aria-label="Risk">${RK_IKON}</button>`,
    );
    rk.simge = document.querySelector('#simge-serit [data-bolum="risk"]');
    dinle(rk.simge, "click", () => { if (rk.bolum.hidden) rkGoster(true, { sec: false }); }, RK_MODUL);
  }

  const kap = document.querySelector("#ust-araclar");
  if (kap) {
    kap.insertAdjacentHTML(
      "beforeend",
      `<button id="risk-dugme" type="button" class="d kare" data-ipucu="Pozisyon / risk hesaplayıcı" aria-label="Pozisyon / risk hesaplayıcı" aria-pressed="false">${RK_IKON}</button>`,
    );
    rk.dugme = document.querySelector("#risk-dugme");
    dinle(rk.dugme, "click", () => rkGoster(rk.bolum.hidden, { odak: true }), RK_MODUL);
  }

  olay.dinle("mum", rkFiyatIzle, RK_MODUL);
  olay.dinle("kurulum", rkFiyatIzle, RK_MODUL);
  olay.dinle("sonMum", rkFiyatIzle, RK_MODUL);   // canlı modda açık mumun fiyatı değişti
  if (rkAyarOku().acik) rkGoster(true, { sec: false });
})();

modulHazir("risk-panel");
