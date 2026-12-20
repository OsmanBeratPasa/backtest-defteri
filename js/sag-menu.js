"use strict";

const SAG_MENU_MODUL = "sag-menu";
const sagMenuMiknatislar = [["kapali", "Kapalı"], ["zayif", "Zayıf"], ["guclu", "Güçlü"]];
let sagMenuKilitliZaman = null;

function sagMenuImleciYaz() {
  const alan = $("#grafik"), olcek = grafik.timeScale();
  const t = sagMenuKilitliZaman;
  const x = t != null && t <= durum.mumlar?.[durum.i]?.[0] ? xHesapla(t) : null;
  const gorunur = x != null && x >= 0 && x < olcek.width();
  alan.classList.toggle("sag-menu-kilitli-imlec", gorunur);
  if (!gorunur) return;
  for (const [ad, deger] of [["--sag-menu-imlec-x", Math.round(x)], ["--sag-menu-eksen-h", olcek.height()]]) {
    const px = deger + "px";
    if (alan.style.getPropertyValue(ad) !== px) alan.style.setProperty(ad, px);
  }
}
const sagMenuImleciGuncelle = kareBirlestir(SAG_MENU_MODUL, sagMenuImleciYaz);
// Kilit yokken (çoğu zaman) kare planlamaz.
const sagMenuKilitliysaGuncelle = () => { if (sagMenuKilitliZaman != null) sagMenuImleciGuncelle(); };
grafik.timeScale().subscribeVisibleLogicalRangeChange(guvenli(SAG_MENU_MODUL, sagMenuKilitliysaGuncelle));
grafik.timeScale().subscribeSizeChange(guvenli(SAG_MENU_MODUL, sagMenuKilitliysaGuncelle));
olay.dinle("mum", sagMenuKilitliysaGuncelle, SAG_MENU_MODUL);
olay.dinle("kurulum", () => {
  sagMenuKilitliZaman = null;
  sagMenuImleciYaz();
}, SAG_MENU_MODUL);

function sagMenuYatayEkle(n, alarm = false) {
  if (!cizim.turler.yatay) return;
  if (cizimlerGizli()) cizimGizle(false);
  const c = { id: yeniId(), tur: "yatay", n: [n] };
  if (alarm) c.stil = { alarm: true };
  cizimler().push(c);
  cizim.secili = c.id;
  cizimDegisti();
}

async function sagMenuFiyatKopyala(p) {
  const fiyat = fiyatBicimle(p);
  try {
    await navigator.clipboard.writeText(fiyat);
  } catch {
    const alan = blOge("textarea", "sag-menu-pano", { "aria-label": "Kopyalanacak fiyat" });
    const odak = document.activeElement;
    alan.value = fiyat;
    document.body.append(alan);
    alan.select();
    try {
      if (!document.execCommand("copy")) bildir("Fiyat panoya kopyalanamadı.", "warning");
    } finally {
      alan.remove();
      odak?.focus({ preventScroll: true });
    }
  }
}

function sagMenuAc(e, c, n, j) {
  if (typeof acilirKutu === "undefined" || typeof blOge !== "function") {
    if (c) cizimSil(c); else olay.yay("bosSagTik", { x: e.clientX, y: e.clientY });
    return;
  }
  const capa = { x: e.clientX, y: e.clientY };
  const menu = blOge("div", "sag-menu");
  const ayir = () => menu.append(blOge("div", "bl-ayrac"));
  const ekle = (id, yazi, tikla, etkin = true, acik) => {
    const b = blOge("button", "sag-menu-satir", {
      type: "button", "data-sag-menu": id, yazi, disabled: etkin ? null : true,
      "aria-pressed": acik == null ? null : String(acik),
    });
    dinle(b, "click", () => { acilirKutu.kapat(); return tikla(); }, SAG_MENU_MODUL);
    menu.append(b);
  };
  if (c) {
    const cizimAraci = cizimGrubuMu(c);
    ekle("ayar", "Ayarlar", () => {
      cizim.secili = c.id;
      yenidenCiz();
      if (typeof cizimAyarAc === "function") cizimAyarAc(c);
    }, typeof cizimAyarAc === "function" && (cizimAraci || typeof cizim.turler[c.tur]?.ayarlar === "function"));
    if (cizimAraci) {
      ekle("cogalt", "Çoğalt", () => cizimCogalt(c));
      ekle("kilit", c.kilitli ? "Kilidi aç" : "Kilitle", () => cizimKilidiDegistir(c));
      ekle("one", "Öne getir", () => cizimSirala(c, true));
      ekle("arkaya", "Arkaya gönder", () => cizimSirala(c, false));
      ekle("gizle", "Gizle", () => {
        c.gizli = true;
        if (cizim.secili === c.id) cizim.secili = null;
        cizimDegisti();
      });
      if (typeof stilSablonMenusu === "function") ekle("sablon", "Şablon", () => stilSablonMenusu(c, capa), !cizimKilitliMi(c));
    }
    ayir();
    ekle("sil", "Sil", () => cizimSil(c));
  } else {
    const kilitli = sagMenuKilitliZaman != null;
    const acikMum = n && j != null && j >= 0 && j <= durum.i;
    const kilitZamani = acikMum ? durum.mumlar[j][0] : null;
    ekle("gorunum", "Görünüm ayarları", () => grafikAyarAc(), typeof grafikAyarAc === "function");
    ekle("kopyala", "Fiyatı kopyala", () => sagMenuFiyatKopyala(n.p), !!n);
    const yatayVar = !!cizim.turler.yatay;
    ekle("yatay", "Bu fiyata yatay çizgi", () => sagMenuYatayEkle(n), !!n && yatayVar);
    ekle("alarm", "Bu fiyata alarm", () => sagMenuYatayEkle(n, true), !!n && yatayVar && typeof ALARM_STIL_ALANI !== "undefined");
    ekle("imlec", kilitli ? "Dikey imleç kilidini çöz" : "Dikey imleci bu zamana kilitle", () => {
      sagMenuKilitliZaman = kilitli ? null : kilitZamani;
      sagMenuImleciYaz();
    }, kilitli || acikMum);
    ekle("sigdir", "Görünümü sığdır", () => {
      // Bütün veriyi yüklemez: açılmış son mumlara döner, fiyat ölçeği otomatik olur.
      grafik.priceScale("right").applyOptions({ autoScale: true });
      sagaYasla(false);
    });
    ekle("gizle", cizimlerGizli() ? "Çizimleri göster" : "Çizimleri gizle", () => cizimGizle(!cizimlerGizli()));
    ekle("sil", "Bütün çizimleri sil", () => $("#hepsini-sil")?.click());
    ayir();
    const cizimeMenu = ayar.cizimSagTik === "menu";
    ekle("sag-tik-tercihi", "Çizime sağ tık · " + (cizimeMenu ? "Menü aç" : "Sil"), () => {
      if (cizimeMenu) delete ayar.cizimSagTik;
      else ayar.cizimSagTik = "menu";
      ayarKaydet();
      sagMenuAc(e, null, n, j);
      document.querySelector('[data-sag-menu="sag-tik-tercihi"]')?.focus();
    }, true, cizimeMenu);
    const mod = cizimMiknatisModu();
    ekle("miknatis", "Mıknatıs · " + sagMenuMiknatislar.find(([ad]) => ad === mod)[1], () => {
      const secenekler = blOge("div", "sag-menu");
      for (const [ad, yazi] of sagMenuMiknatislar) {
        const b = blOge("button", "sag-menu-satir", {
          type: "button", "data-miknatis": ad, "aria-pressed": String(ad === mod), yazi,
        });
        dinle(b, "click", () => {
          if (ad === "kapali") delete ayar.miknatis; else ayar.miknatis = ad;
          ayarKaydet();
          acilirKutu.kapat();
        }, SAG_MENU_MODUL);
        secenekler.append(b);
      }
      if (typeof blOkGezinti === "function") blOkGezinti(secenekler, ".sag-menu-satir");
      acilirKutu.ac(capa, secenekler, { sinif: "sag-menu-kutu", etiket: "Mıknatıs", odak: secenekler.querySelector('[aria-pressed="true"]') });
    });
  }
  if (typeof blOkGezinti === "function") blOkGezinti(menu, ".sag-menu-satir");
  acilirKutu.ac(capa, menu, { sinif: "sag-menu-kutu", etiket: c ? cizimAdi(c) : "Grafik işlemleri",
    odak: menu.querySelector("button:not(:disabled)") });
}

olay.dinle("kurulum", () => {
  if (document.querySelector(".sag-menu-kutu")) acilirKutu.kapat();
}, SAG_MENU_MODUL);

modulHazir("sag-menu");
