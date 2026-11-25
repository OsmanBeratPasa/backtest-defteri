"use strict";

// Pozisyon / risk hesaplayıcı arayüzü: üst çubuktaki #ust-araclar kabına düğme ekler; tıklayınca
// pencere.ac ile sağ panelde (#sag-panel) hesaplayıcıyı açar. Hesaplama js/hesap/risk.js'tedir.
// Üst düzey adların tamamı rk / RK_ öneki taşır.

const RK_MODUL = "risk-panel";
const RK_VARSAYILAN = { bakiye: 1000, riskYuzde: 1, kaldirac: null, komisyonYuzde: 0.05 };
const RK_IKON =
  '<svg viewBox="0 0 20 20" aria-hidden="true">' +
  '<rect x="4" y="2.5" width="12" height="15" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
  '<rect x="6.5" y="5" width="7" height="3" rx="0.6" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
  '<path d="M7 11h1.5M11.5 11H13M7 14h1.5M11.5 14H13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
  "</svg>";

const RK_GIRDI_BICIM = new Intl.NumberFormat("tr-TR", { useGrouping: false, maximumFractionDigits: 8 });
const RK_YUZDE_BICIM = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const RK_MIKTAR_BICIM = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 6 });

let rkAcikPencere = null;
let rkDugme = null;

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
  return { bakiye, riskYuzde, kaldirac, komisyonYuzde };
}

function rkAyarYaz(degisiklik) {
  ayar.risk = { ...rkAyarOku(), ...degisiklik };
  ayarKaydet();
}

// Grafikte görünen son mumun kapanışı; replay açıkken durum.i'den sonrasına asla bakmaz.
function rkSonKapanis() {
  if (!durum.mumlar || durum.i < 0) return null;
  const r = typeof gorunenDizi === "function" ? gorunenDizi() : null;
  const j = r && Number.isFinite(r.to) ? Math.max(0, Math.min(durum.i, Math.floor(r.to))) : durum.i;
  return durum.mumlar[j]?.[4] ?? null;
}

function rkAlanOku(girdi, istegeBagli) {
  const metin = girdi.value.trim();
  if (!metin) return istegeBagli ? { bos: true, deger: null } : { bos: true, deger: NaN };
  return { bos: false, deger: sayiOku(metin) };
}

function rkPanelKur() {
  const kayitli = rkAyarOku();
  const varsayilanGiris = rkSonKapanis();
  const alan = (ad, etiket, ek = {}) => {
    const k = blOge("label", "rk-alan", { "data-rk-alan": ad }, [
      blOge("span", "rk-etiket", { yazi: etiket }),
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

  const tablo = blOge("div", "rk-sonuc", { "data-rk-tablo": true, hidden: true }, [
    blOge("div", "rk-ozet", null, [
      blOge("span", "rk-yon", { "data-rk-cikti": "yon" }),
      blOge("strong", "rk-miktar sayi", { "data-rk-cikti": "miktar" }),
    ]),
    blOge("div", "rk-satir", null, [
      blOge("span", null, { yazi: "Pozisyon değeri" }),
      blOge("b", "rk-deger sayi", { "data-rk-cikti": "pozisyonDegeri" }),
    ]),
    blOge("div", "rk-satir", null, [
      blOge("span", null, { yazi: "Risk tutarı" }),
      blOge("b", "rk-deger sayi", { "data-rk-cikti": "riskTutari" }),
    ]),
    blOge("div", "rk-satir", null, [
      blOge("span", null, { yazi: "Stop mesafesi" }),
      blOge("b", "rk-deger sayi", { "data-rk-cikti": "mesafe" }),
    ]),
    blOge("div", "rk-satir", null, [
      blOge("span", null, { yazi: "Komisyon (giriş + çıkış)" }),
      blOge("b", "rk-deger sayi", { "data-rk-cikti": "komisyonTutari" }),
    ]),
    blOge("div", "rk-satir", { "data-rk-satir": "gerekenTeminat", hidden: true }, [
      blOge("span", null, { yazi: "Gereken teminat" }),
      blOge("b", "rk-deger sayi", { "data-rk-cikti": "gerekenTeminat" }),
    ]),
    blOge("div", "rk-satir", { "data-rk-satir": "hedefKazanc", hidden: true }, [
      blOge("span", null, { yazi: "Hedef kazanç" }),
      blOge("b", "rk-deger sayi", { "data-rk-cikti": "hedefKazanc" }),
    ]),
    blOge("div", "rk-satir", { "data-rk-satir": "rr", hidden: true }, [
      blOge("span", null, { yazi: "Risk / ödül" }),
      blOge("b", "rk-deger sayi", { "data-rk-cikti": "rr" }),
    ]),
  ]);

  const mesajEl = blOge("p", "rk-mesaj", { "data-rk-hata": true });

  const icerik = blOge("div", "rk-panel", null, [
    blOge("div", "rk-iki", null, [
      alan("bakiye", "Bakiye", { deger: kayitli.bakiye }),
      alan("riskYuzde", "Risk (%)", { deger: kayitli.riskYuzde }),
    ]),
    alan("giris", "Giriş", { deger: varsayilanGiris }),
    alan("stop", "Stop"),
    alan("hedef", "Hedef", { yerTutucu: "İsteğe bağlı" }),
    blOge("div", "rk-iki", null, [
      alan("kaldirac", "Kaldıraç", { deger: kayitli.kaldirac, yerTutucu: "İsteğe bağlı" }),
      alan("komisyonYuzde", "Komisyon (%)", {
        deger: kayitli.komisyonYuzde,
        ipucu: "Tek yön komisyon yüzdesi; giriş ve çıkış için iki katı uygulanır",
      }),
    ]),
    blOge("div", "rk-ayrac"),
    mesajEl,
    tablo,
  ]);

  const girdiler = Object.fromEntries([...icerik.querySelectorAll("[data-rk]")].map((g) => [g.dataset.rk, g]));
  const ciktilar = Object.fromEntries([...icerik.querySelectorAll("[data-rk-cikti]")].map((e) => [e.dataset.rkCikti, e]));
  const satirlar = Object.fromEntries([...icerik.querySelectorAll("[data-rk-satir]")].map((e) => [e.dataset.rkSatir, e]));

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
    ciktilar.pozisyonDegeri.textContent = rkTutarBicimle(sonuc.pozisyonDegeri);
    ciktilar.riskTutari.textContent = rkTutarBicimle(sonuc.riskTutari);
    ciktilar.mesafe.textContent = `${rkTutarBicimle(sonuc.fiyatMesafesi)} (%${RK_YUZDE_BICIM.format(sonuc.mesafeYuzde)})`;
    ciktilar.komisyonTutari.textContent = rkTutarBicimle(sonuc.komisyonTutari);

    satirlar.gerekenTeminat.hidden = sonuc.gerekenTeminat == null;
    if (sonuc.gerekenTeminat != null) ciktilar.gerekenTeminat.textContent = rkTutarBicimle(sonuc.gerekenTeminat);

    const hedefVar = sonuc.hedefKazanc != null;
    satirlar.hedefKazanc.hidden = !hedefVar;
    satirlar.rr.hidden = !hedefVar;
    if (hedefVar) {
      ciktilar.hedefKazanc.textContent = rkTutarBicimle(sonuc.hedefKazanc);
      ciktilar.hedefKazanc.dataset.isaret = sonuc.hedefKazanc > 0 ? "arti" : sonuc.hedefKazanc < 0 ? "eksi" : "";
      ciktilar.rr.textContent = rkRrBicimle(sonuc.rr);
      ciktilar.rr.dataset.isaret = sonuc.rr > 0 ? "arti" : sonuc.rr < 0 ? "eksi" : "";
    }
  }

  for (const g of Object.values(girdiler)) {
    dinle(g, "input", () => guncelle(true), RK_MODUL);
  }
  guncelle(false);

  return { icerik, stopGirdi: girdiler.stop };
}

function rkPanelAc() {
  if (typeof pencere !== "object" || typeof yaziDugme !== "function" || typeof riskHesapla !== "function") {
    bildir("Pozisyon / risk hesaplayıcı açılamadı: bileşenler yüklenmemiş.", "warning");
    return null;
  }
  const { icerik, stopGirdi } = rkPanelKur();
  const p = pencere.ac({
    baslik: "Pozisyon / risk hesaplayıcı",
    genislik: 280,
    icerik,
    altSag: yaziDugme({ yazi: "Kapat", birincil: true, tikla: () => p.kapat() }),
    kapaninca() {
      if (rkAcikPencere === p) rkAcikPencere = null;
      if (rkDugme) rkDugme.setAttribute("aria-pressed", "false");
    },
  });
  p.el.classList.add("rk-pencere");
  rkAcikPencere = p;
  if (rkDugme) rkDugme.setAttribute("aria-pressed", "true");
  stopGirdi.focus();
  return p;
}

(function rkDugmeKur() {
  const kap = document.querySelector("#ust-araclar");
  if (!kap) return;
  kap.insertAdjacentHTML(
    "beforeend",
    `<button id="risk-dugme" type="button" class="d kare" data-ipucu="Pozisyon / risk hesaplayıcı" aria-label="Pozisyon / risk hesaplayıcı" aria-pressed="false">${RK_IKON}</button>`,
  );
  rkDugme = document.querySelector("#risk-dugme");
  if (!rkDugme) return;
  dinle(rkDugme, "click", () => {
    if (rkAcikPencere?.acik) rkAcikPencere.kapat();
    else rkPanelAc();
  }, RK_MODUL);
})();

modulHazir("risk-panel");
