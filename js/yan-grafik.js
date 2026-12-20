"use strict";

// Yan grafik bölmeleri ve yerleşim (Tur 16, 16b): ana grafiğin yanında 1 (İkili) ya da 2 (Üçlü) izleyici
// yan bölme. Her bölme kendi Lightweight Charts örneğini, mum + hacim serisini ve köşe zaman dilimi seçicisini
// taşır; pariteyi ve replay saatini (replaySaati()) ana grafikten izler.
//
// Kurallar:
//  - İzleyicidir: durum'a, grafik'e, mumSerisi'ne, hacimSerisi'ne, ayar.yerlesim dışındaki alanlara ve
//    js/kor.js biçimleyicilerine dokunmaz.
//  - Geleceği gizler: yan dilimdeki veriyi yalnız omYanGorunum(ana, anaZd, yan, yanZd, saat) üzerinden kurar.
//  - Çekirdek değildir: omYanGorunum yoksa ya da bir bölme hata verirse yalnız o bölme mesaj gösterir,
//    ana grafik ve diğer bölmeler çalışmayı sürdürür.
//  - Üst düzey adların tamamı yg / YG_ ön eki taşır.

const YG_MODUL = "yan-grafik";
const YG_MIN_GENISLIK = 1100;
const YG_PENCERE = 3000;
const YG_DUZENLER = ["tek", "ikili", "uclu"];
const YG_ZDLER = Object.keys(ZD);
const YG_VARSAYILAN = { duzen: "tek", zd: ["1D", "15m"], yon: "yatay", anaOran: 62, imlecEsle: true, olcekEsle: false };

const YG_DUZEN_BILGI = {
  tek: { ad: "Tek", ek: "1 grafik" },
  ikili: { ad: "İkili", ek: "Ana + 1 yan" },
  uclu: { ad: "Üçlü", ek: "Ana + 2 yan" },
};

const YG_IKONLAR = {
  tek:
    '<svg viewBox="0 0 20 20" aria-hidden="true">' +
    '<rect x="3" y="4" width="14" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
    "</svg>",
  ikili:
    '<svg viewBox="0 0 20 20" aria-hidden="true">' +
    '<rect x="3" y="4" width="14" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
    '<path d="M11.5 4v12" stroke="currentColor" stroke-width="1.4"/>' +
    "</svg>",
  uclu:
    '<svg viewBox="0 0 20 20" aria-hidden="true">' +
    '<rect x="3" y="4" width="14" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
    '<path d="M11.5 4v12M11.5 10H17" stroke="currentColor" stroke-width="1.4"/>' +
    "</svg>",
};

const ygDurum = {
  duzen: "tek",
  zd: ["1D", "15m"],
  bolmeler: [],
  dar: false,
  dugme: null,
  kap: null,
  alan: null,
  yedekMenu: null,
  yuklenen: new Map(),
  akislar: new Map(),
  canliDiziler: new Map(),
};

function ygAyarOku() {
  const ham = ayar && typeof ayar.yerlesim === "object" && ayar.yerlesim ? ayar.yerlesim : {};
  const duzen = YG_DUZENLER.includes(ham.duzen) ? ham.duzen : YG_VARSAYILAN.duzen;
  const hamZd = Array.isArray(ham.zd) ? ham.zd : [];
  const zd = [
    YG_ZDLER.includes(hamZd[0]) ? hamZd[0] : YG_VARSAYILAN.zd[0],
    YG_ZDLER.includes(hamZd[1]) ? hamZd[1] : YG_VARSAYILAN.zd[1],
  ];
  return {
    duzen, zd,
    yon: ham.yon === "dikey" ? "dikey" : YG_VARSAYILAN.yon,
    anaOran: Number.isFinite(ham.anaOran) && ham.anaOran >= 35 && ham.anaOran <= 80
      ? ham.anaOran : YG_VARSAYILAN.anaOran,
    imlecEsle: ham.imlecEsle !== false,
    olcekEsle: ham.olcekEsle === true,
  };
}

function ygAyarYaz(degisiklik) {
  const onceki = ayar.yerlesim;
  const kayit = onceki && typeof onceki === "object" && !Array.isArray(onceki) ? onceki : {};
  ayar.yerlesim = { ...kayit, ...degisiklik, duzen: ygDurum.duzen, zd: [...ygDurum.zd] };
  ayarKaydet();
}

const ygDarMi = () => window.innerWidth < YG_MIN_GENISLIK;

function ygHedefSayi() {
  if (ygDarMi() || ygDurum.duzen === "tek") return 0;
  return ygDurum.duzen === "ikili" ? 1 : 2;
}

const ygMumNoktasi = (m) => ({ time: m[0], open: m[1], high: m[2], low: m[3], close: m[4] });
const ygHacimNoktasi = (m, r) => ({ time: m[0], value: m[5], color: m[4] >= m[1] ? r.hacimY : r.hacimA });

// Aynı anda birden çok bölme aynı parite/zaman dilimini isterse tek veriYukle çağrısı paylaşılır.
function ygVeriAl(parite, zd) {
  const anahtar = `${parite}_${zd}`;
  if (window.VERI?.[anahtar]) return Promise.resolve(window.VERI[anahtar]);
  if (ygDurum.yuklenen.has(anahtar)) return ygDurum.yuklenen.get(anahtar);
  const p = veriYukle(parite, zd).finally(() => ygDurum.yuklenen.delete(anahtar));
  ygDurum.yuklenen.set(anahtar, p);
  return p;
}

function ygMesajYaz(bolme, metin) {
  if (!bolme?.mesajEl || bolme.mesajMetin === metin) return;
  bolme.mesajMetin = metin;
  bolme.mesajEl.textContent = metin;
  bolme.mesajEl.hidden = !metin;
}

function ygDurumYaz(bolme, metin) {
  if (!bolme?.durumEl || bolme.durumMetin === metin) return;
  bolme.durumMetin = metin;
  bolme.durumEl.textContent = metin;
  bolme.durumEl.hidden = !metin;
}

function ygEksikMesaji(bolme) {
  if (bolme.canli?.hata) return "Canlı veri alınamadı";
  if (typeof korAcik === "function" && korAcik()) return "Bu bölmede veri yok";
  return "Bu tarihte bu zaman diliminin verisi yok";
}

// ─── 16d: canlı mod yardımcıları ─────────────────────────────────────────────
function ygCanliKaynak() {
  if (!BINANCE_PARITELERI.has(durum.parite)) return null; // forex: canlı veri yok
  const t = window.canliTest;
  if (t?.kapali) return null;
  if (t && typeof t.eksikMumlar === "function" && typeof t.akis === "function") return t;
  if (typeof bnEksikMumlar === "function" && typeof bnAkis === "function") {
    return { eksikMumlar: bnEksikMumlar, akis: bnAkis };
  }
  return null;
}

const ygCanliGecerli = (m) => Array.isArray(m) && m.length >= 6 && m.slice(0, 6).every((v) => Number.isFinite(v));
const ygCanliMumu = (m) => (m.length >= 7 && Number.isFinite(m[6]) ? m.slice(0, 7) : m.slice(0, 6));

function ygCanliBirlestir(taban, gelen) {
  const yeni = Array.isArray(taban) ? taban.slice() : [];
  for (const g of gelen || []) {
    if (!ygCanliGecerli(g)) continue;
    const m = ygCanliMumu(g);
    if (!yeni.length || m[0] > yeni[yeni.length - 1][0]) {
      yeni.push(m);
      continue;
    }
    let k = yeni.length - 1;
    while (k > 0 && yeni[k][0] > m[0]) k--;
    if (yeni[k][0] === m[0]) yeni[k] = m;
  }
  return yeni;
}

// Replay açıkken daima replaySaati(); canlı küçük dilimde kendi akışının son mumuna kadar izin verilir.
function ygSaat(bolme) {
  if (!durum.replay && bolme.canli?.hazir && bolme.yan?.length) {
    return bolme.yan[bolme.yan.length - 1][0] + ZD[bolme.zd];
  }
  return replaySaati();
}

// Canlı modda büyük yan dilimin dosya sonundan sonraki kapanmış mumlarını ana canlı diziden kurar (ağ isteği yok).
function ygBuyukCanliTamamla(bolme) {
  if (durum.replay || bolme.parite !== durum.parite || !(ZD[bolme.zd] > ZD[durum.zd]) || !bolme.dosyaYan?.length || typeof omOlusan !== "function") return;
  const ana = durum.mumlar;
  const anaZd = ZD[durum.zd];
  const yanZd = ZD[bolme.zd];
  const saat = replaySaati();
  if (!ana?.length || !Number.isFinite(saat)) return;
  const simdiKova = zdKova(saat - 1, yanZd);
  const sonYanT = bolme.yan?.length ? bolme.yan[bolme.yan.length - 1][0] : -Infinity;
  const ilkTamKova = zdKova(ana[0][0] + yanZd - 1, yanZd);
  let b = Math.max(sonYanT + yanZd, ilkTamKova);
  if (b >= simdiKova) return;
  if (!bolme.yan || bolme.yan === bolme.dosyaYan) bolme.yan = bolme.dosyaYan.slice();
  while (b < simdiKova) {
    const m = omOlusan(ana, anaZd, yanZd, b + yanZd);
    if (m) bolme.yan.push(m);
    b += yanZd;
  }
}

function ygCanliKapat(bolme) {
  if (!bolme) return;
  const kayit = bolme.canli;
  bolme.canli = null;
  ygDurumYaz(bolme, "");
  if (!kayit) return;
  kayit.bolmeler.delete(bolme);
  if (kayit.bolmeler.size > 0) return;
  kayit.kusak++;
  if (ygDurum.akislar.get(kayit.anahtar) === kayit) ygDurum.akislar.delete(kayit.anahtar);
  const akis = kayit.akis;
  kayit.akis = null;
  if (akis) guvenli(YG_MODUL, () => akis.kapat())();
}

function ygCanliDurumYay(kayit, ad) {
  if (ygDurum.akislar.get(kayit.anahtar) !== kayit || durum.replay) return;
  if (ad === "baglandi") kayit.durumMetin = "";
  else if (ad === "koptu") kayit.durumMetin = "Canlı bağlantı koptu";
  else return;
  for (const b of kayit.bolmeler) {
    if (b.aktif && b.canli === kayit) ygDurumYaz(b, kayit.durumMetin);
  }
}

function ygCanliMumYay(kayit, m) {
  if (ygDurum.akislar.get(kayit.anahtar) !== kayit || !ygCanliGecerli(m) || durum.replay || ygDarMi()) return;
  const { anahtar, parite, zd } = kayit;
  const kopya = ygCanliMumu(m);
  let dizi = ygDurum.canliDiziler.get(anahtar) || kayit.dosyaYan;
  if (!dizi) return;
  if (dizi !== kayit.dosyaYan && dizi.length && dizi[dizi.length - 1][0] === kopya[0]) {
    dizi[dizi.length - 1] = kopya;
  } else {
    dizi = ygCanliBirlestir(dizi, [kopya]);
    ygDurum.canliDiziler.set(anahtar, dizi);
  }
  kayit.hazir = true;
  kayit.hata = false;
  kayit.durumMetin = "";

  for (const b of [...kayit.bolmeler]) {
    if (!b.aktif || b.canli !== kayit || b.parite !== parite || b.zd !== zd) continue;
    b.yan = dizi;
    ygDurumYaz(b, "");
    if (b.pencereBos || b.sonT == null || kopya[0] < b.sonT) {
      ygBolmeCalistir(b, ygBolmeSetData);
      continue;
    }
    ygBolmeCalistir(b, (bolme) => {
      const r = renkler();
      bolme.mumSerisi.update(ygMumNoktasi(kopya));
      bolme.hacimSerisi.update(ygHacimNoktasi(kopya, r));
      bolme.son = bolme.yan.length - 1;
      bolme.sonT = kopya[0];
      bolme.olusanT = null;
      bolme.sonOlusan = null;
      ygMesajYaz(bolme, "");
    });
  }
}

function ygCanliBaslat(bolme, parite, zd) {
  if (!bolme?.aktif || durum.replay || ygDarMi() || !(ZD[zd] < ZD[durum.zd])) {
    ygCanliKapat(bolme);
    return;
  }
  const kaynak = ygCanliKaynak();
  if (!kaynak) return;
  const anahtar = `${parite}_${zd}`;
  if (bolme.canli?.anahtar === anahtar && !bolme.canli.hata) return;
  ygCanliKapat(bolme);

  const mevcutKayit = ygDurum.akislar.get(anahtar);
  if (mevcutKayit && !mevcutKayit.hata) {
    mevcutKayit.bolmeler.add(bolme);
    bolme.canli = mevcutKayit;
    if (mevcutKayit.hazir) {
      bolme.yan = ygDurum.canliDiziler.get(anahtar) || bolme.dosyaYan;
      ygDurumYaz(bolme, mevcutKayit.durumMetin);
      ygBolmeCalistir(bolme, ygBolmeSetData);
    }
    return;
  }
  if (mevcutKayit) {
    mevcutKayit.kusak++;
    ygDurum.akislar.delete(anahtar);
  }

  const kayit = {
    anahtar,
    parite,
    zd,
    bolmeler: new Set([bolme]),
    akis: null,
    hazir: false,
    hata: false,
    durumMetin: "",
    kusak: 1,
    dosyaYan: bolme.dosyaYan,
  };
  ygDurum.akislar.set(anahtar, kayit);
  bolme.canli = kayit;

  const taban = ygDurum.canliDiziler.get(anahtar) || bolme.dosyaYan || [];
  const sonZaman = taban.length > 1 ? taban[taban.length - 2][0] : (taban.length ? taban[0][0] - 1 : 0);

  Promise.resolve()
    .then(() => kaynak.eksikMumlar(parite, zd, sonZaman))
    .then((sonuc) => {
      if (ygDurum.akislar.get(anahtar) !== kayit || kayit.kusak !== 1 || !kayit.bolmeler.size || durum.replay || ygDarMi() || durum.parite !== parite) return;
      const mevcut = ygDurum.canliDiziler.get(anahtar) || kayit.dosyaYan;
      const gelen = [...(sonuc?.kapali || []), ...(sonuc?.acik ? [sonuc.acik] : [])];
      const birlesik = ygCanliBirlestir(mevcut, gelen);
      ygDurum.canliDiziler.set(anahtar, birlesik);
      kayit.hazir = true;
      kayit.hata = false;
      kayit.durumMetin = "";

      for (const b of [...kayit.bolmeler]) {
        if (!b.aktif || b.canli !== kayit || b.parite !== parite || b.zd !== zd) continue;
        b.yan = birlesik;
        ygDurumYaz(b, "");
        ygBolmeCalistir(b, ygBolmeSetData);
      }

      try {
        const akis = kaynak.akis(parite, zd, {
          mum: guvenli(YG_MODUL, (m) => ygCanliMumYay(kayit, m)),
          durum: guvenli(YG_MODUL, (ad) => ygCanliDurumYay(kayit, ad)),
        });
        if (ygDurum.akislar.get(anahtar) !== kayit || kayit.kusak !== 1 || !kayit.bolmeler.size || durum.replay || ygDarMi()) {
          guvenli(YG_MODUL, () => akis?.kapat())();
          return;
        }
        kayit.akis = akis || null;
      } catch {
        kayit.hata = true;
        kayit.durumMetin = "Canlı bağlantı kurulamadı";
        for (const b of kayit.bolmeler) {
          if (b.aktif && b.canli === kayit) ygDurumYaz(b, kayit.durumMetin);
        }
      }
    })
    .catch(() => {
      if (ygDurum.akislar.get(anahtar) !== kayit || kayit.kusak !== 1 || !kayit.bolmeler.size || durum.replay || durum.parite !== parite) return;
      kayit.hata = true;
      kayit.durumMetin = "Canlı veri alınamadı";
      for (const b of kayit.bolmeler) {
        if (!b.aktif || b.canli !== kayit) continue;
        ygDurumYaz(b, kayit.durumMetin);
        if (b.pencereBos) ygMesajYaz(b, kayit.durumMetin);
      }
    });
}

function ygSeriBosalt(bolme) {
  bolme.son = -1;
  bolme.sonT = null;
  bolme.olusanT = null;
  bolme.sonOlusan = null;
  bolme.pencereBos = true;
  try {
    bolme.mumSerisi?.setData([]);
    bolme.hacimSerisi?.setData([]);
  } catch { /* bölme bozuksa ana akışı durdurmaz */ }
}

function ygBolmeCalistir(bolme, fn) {
  if (!bolme?.aktif) return;
  const korunan = guvenli(YG_MODUL, () => {
    fn(bolme);
    return true;
  }, false);
  if (!korunan() && bolme.aktif) {
    ygMesajYaz(bolme, "Bu bölme güncellenirken hata oluştu.");
    ygSeriBosalt(bolme);
  }
}

function ygTemaBolme(bolme, r) {
  const ana = grafik.options();
  const o = typeof grafikGorunum === "object" && grafikGorunum ? grafikGorunum : null;
  bolme.grafik.applyOptions({
    layout: {
      background: ana.layout.background,
      textColor: ana.layout.textColor,
      fontSize: ana.layout.fontSize,
      fontFamily: YAZI_TIPI,
      attributionLogo: false,
    },
    grid: ana.grid,
    rightPriceScale: { borderColor: r.cizgi, mode: ygDurum.olcekEsle ? ana.rightPriceScale.mode : LWC.PriceScaleMode.Normal },
    timeScale: { borderColor: r.cizgi },
    crosshair: ana.crosshair,
    handleScale: {
      axisPressedMouseMove: { price: !ygDurum.olcekEsle },
      axisDoubleClickReset: { price: !ygDurum.olcekEsle },
    },
  });
  const saydam = "rgba(0,0,0,0)";
  const govdeAcik = !o || o.govde !== false;
  bolme.mumSerisi.applyOptions({
    upColor: govdeAcik ? r.yukari : saydam,
    downColor: govdeAcik ? r.asagi : saydam,
    borderVisible: !!o?.kenar,
    borderUpColor: o?.kenarY || r.yukari,
    borderDownColor: o?.kenarA || r.asagi,
    wickVisible: !o || o.fitil !== false,
    wickUpColor: o?.fitilY || r.yukari,
    wickDownColor: o?.fitilA || r.asagi,
  });
  bolme.hacimSerisi.applyOptions({ visible: !o || o.hacim !== false });
}

function ygHacimYenile(bolme, r) {
  if (bolme.pencereBos || !bolme.yan || bolme.son < 0) return;
  const bas = Math.max(0, bolme.son - (YG_PENCERE - 1));
  const hacimler = [];
  for (let k = bas; k <= bolme.son; k++) hacimler.push(ygHacimNoktasi(bolme.yan[k], r));
  if (bolme.sonOlusan && bolme.sonOlusan[0] > bolme.yan[bolme.son][0]) {
    hacimler.push(ygHacimNoktasi(bolme.sonOlusan, r));
  }
  const aralik = bolme.grafik.timeScale().getVisibleLogicalRange();
  bolme.hacimSerisi.setData(hacimler);
  if (aralik) bolme.grafik.timeScale().setVisibleLogicalRange(aralik);
}

function ygZdDugmeleriYaz(bolme) {
  for (const d of bolme.zdDugmeleri) {
    const z = d.dataset.ygZd;
    d.setAttribute("aria-pressed", String(z === bolme.zd));
    d.classList.toggle("yg-ayni", z === durum.zd);
  }
}

function ygBolmeSetData(bolme) {
  if (typeof omYanGorunum !== "function") {
    ygMesajYaz(bolme, "Oluşan mum hesabı yüklenemedi.");
    ygSeriBosalt(bolme);
    return;
  }
  if (!durum.replay) {
    if (bolme.zd === durum.zd) bolme.yan = durum.mumlar;
    else if (ZD[bolme.zd] > ZD[durum.zd]) ygBuyukCanliTamamla(bolme);
  }
  const saat = ygSaat(bolme);
  const sonuc = omYanGorunum(durum.mumlar, ZD[durum.zd], bolme.yan, ZD[bolme.zd], saat);
  if (!sonuc || sonuc.eksik || sonuc.son < 0) {
    ygMesajYaz(bolme, ygEksikMesaji(bolme));
    ygSeriBosalt(bolme);
    return;
  }
  ygMesajYaz(bolme, "");
  const r = renkler();
  const bas = Math.max(0, sonuc.son - (YG_PENCERE - 1));
  const mumlar = [];
  const hacimler = [];
  for (let k = bas; k <= sonuc.son; k++) {
    const m = bolme.yan[k];
    mumlar.push(ygMumNoktasi(m));
    hacimler.push(ygHacimNoktasi(m, r));
  }
  const olusanGecerli = !!(sonuc.olusan && sonuc.olusan[0] > bolme.yan[sonuc.son][0]);
  if (olusanGecerli) {
    mumlar.push(ygMumNoktasi(sonuc.olusan));
    hacimler.push(ygHacimNoktasi(sonuc.olusan, r));
  }
  bolme.mumSerisi.applyOptions({ priceFormat: fiyatSecenegi() }); // parite ondalığı (EURUSD 5)
  bolme.mumSerisi.setData(mumlar);
  bolme.hacimSerisi.setData(hacimler);
  bolme.son = sonuc.son;
  bolme.sonT = mumlar.length ? mumlar[mumlar.length - 1].time : null;
  bolme.olusanT = olusanGecerli ? sonuc.olusan[0] : null;
  bolme.sonOlusan = olusanGecerli ? sonuc.olusan : null;
  bolme.pencereBos = false;
  bolme.grafik.timeScale().scrollToRealTime();
  ygOlcekPlanla();
}

function ygBolmeGuncelle(bolme) {
  if (!bolme.aktif || !bolme.yan || bolme.parite !== durum.parite || !durum.mumlar || durum.i < 0) return;
  if (typeof omYanGorunum !== "function") {
    ygMesajYaz(bolme, "Oluşan mum hesabı yüklenemedi.");
    ygSeriBosalt(bolme);
    return;
  }
  if (!durum.replay) {
    if (ZD[bolme.zd] < ZD[durum.zd] && bolme.canli?.hazir) return;
    if (bolme.zd === durum.zd) bolme.yan = durum.mumlar;
    else if (ZD[bolme.zd] > ZD[durum.zd]) ygBuyukCanliTamamla(bolme);
  }
  const saat = ygSaat(bolme);
  const sonuc = omYanGorunum(durum.mumlar, ZD[durum.zd], bolme.yan, ZD[bolme.zd], saat);
  if (!sonuc || sonuc.eksik || sonuc.son < 0) {
    if (!bolme.pencereBos) {
      ygMesajYaz(bolme, ygEksikMesaji(bolme));
      ygSeriBosalt(bolme);
    }
    return;
  }
  if (
    bolme.pencereBos ||
    bolme.son < 0 ||
    bolme.sonT == null ||
    sonuc.son < bolme.son ||
    sonuc.son - bolme.son > 100
  ) {
    return ygBolmeSetData(bolme);
  }
  if (bolme.olusanT != null && !sonuc.olusan && bolme.yan[sonuc.son][0] < bolme.olusanT) {
    return ygBolmeSetData(bolme);
  }
  if (bolme.son + 1 <= sonuc.son && bolme.yan[bolme.son + 1][0] < bolme.sonT) {
    return ygBolmeSetData(bolme);
  }

  const r = renkler();
  for (let k = bolme.son + 1; k <= sonuc.son; k++) {
    const m = bolme.yan[k];
    bolme.mumSerisi.update(ygMumNoktasi(m));
    bolme.hacimSerisi.update(ygHacimNoktasi(m, r));
    bolme.sonT = m[0];
  }
  if (!durum.replay && !sonuc.olusan && sonuc.son === bolme.son) {
    const sonMum = bolme.yan[sonuc.son];
    if (sonMum && sonMum[0] === bolme.sonT) {
      bolme.mumSerisi.update(ygMumNoktasi(sonMum));
      bolme.hacimSerisi.update(ygHacimNoktasi(sonMum, r));
    }
  }
  bolme.son = sonuc.son;

  if (sonuc.olusan) {
    if (sonuc.olusan[0] < bolme.sonT) return ygBolmeSetData(bolme);
    bolme.mumSerisi.update(ygMumNoktasi(sonuc.olusan));
    bolme.hacimSerisi.update(ygHacimNoktasi(sonuc.olusan, r));
    bolme.sonT = sonuc.olusan[0];
    bolme.olusanT = sonuc.olusan[0];
    bolme.sonOlusan = sonuc.olusan;
  } else {
    bolme.olusanT = null;
    bolme.sonOlusan = null;
  }
  ygMesajYaz(bolme, "");
}

function ygBolmeKur(bolme) {
  if (!bolme?.aktif) return;
  const kusak = ++bolme.kusak;
  ygZdDugmeleriYaz(bolme);
  if (bolme.parite != null && bolme.parite !== durum.parite) {
    bolme.parite = null;
    bolme.veriZd = null;
    bolme.dosyaYan = null;
    bolme.yan = null;
    ygSeriBosalt(bolme);
    ygMesajYaz(bolme, "");
  }
  if (durum.replay || !(ZD[bolme.zd] < ZD[durum.zd]) || bolme.canli?.parite !== durum.parite || bolme.canli?.zd !== bolme.zd) {
    ygCanliKapat(bolme);
  }
  if (!durum.mumlar || durum.i < 0 || !durum.mumlar[durum.i]) return;
  if (typeof omYanGorunum !== "function") {
    ygMesajYaz(bolme, "Oluşan mum hesabı yüklenemedi.");
    ygSeriBosalt(bolme);
    return;
  }

  const parite = durum.parite;
  const zd = bolme.zd;
  const anahtar = `${parite}_${zd}`;
  const bellek = window.VERI?.[anahtar];

  const yerlestir = (dosya) => {
    bolme.parite = parite;
    bolme.veriZd = zd;
    bolme.dosyaYan = dosya;
    if (durum.replay) {
      bolme.yan = dosya;
    } else if (zd === durum.zd) {
      bolme.yan = durum.mumlar;
    } else if (ZD[zd] < ZD[durum.zd]) {
      bolme.yan = ygDurum.canliDiziler.get(anahtar) || dosya;
    } else {
      bolme.yan = dosya;
    }
    ygBolmeCalistir(bolme, ygBolmeSetData);
    if (!durum.replay && ZD[zd] < ZD[durum.zd]) ygCanliBaslat(bolme, parite, zd);
  };

  if (bolme.dosyaYan && bolme.parite === parite && bolme.veriZd === zd && (!bellek || bellek === bolme.dosyaYan)) {
    yerlestir(bolme.dosyaYan);
    return;
  }

  ygVeriAl(parite, zd)
    .then((yan) => {
      if (kusak !== bolme.kusak || !bolme.aktif || ygDarMi() || durum.parite !== parite) return;
      yerlestir(yan);
    })
    .catch(() => {
      if (kusak !== bolme.kusak || !bolme.aktif || durum.parite !== parite) return;
      ygCanliKapat(bolme);
      bolme.dosyaYan = null;
      bolme.yan = null;
      bolme.parite = null;
      bolme.veriZd = null;
      ygMesajYaz(bolme, "Veri dosyası yok");
      ygSeriBosalt(bolme);
    });
}

function ygBolmeZdSec(indeks, yeniZd) {
  if (!YG_ZDLER.includes(yeniZd)) return;
  const bolme = ygDurum.bolmeler[indeks];
  if (ygDurum.zd[indeks] === yeniZd) {
    if (bolme?.canli?.hata && !durum.replay && durum.mumlar) ygCanliBaslat(bolme, durum.parite, yeniZd);
    return;
  }
  ygDurum.zd[indeks] = yeniZd;
  ygAyarYaz({ zd: ygDurum.zd });
  if (!bolme) return;
  ygCanliKapat(bolme);
  bolme.zd = yeniZd;
  bolme.dosyaYan = null;
  bolme.yan = null;
  bolme.veriZd = null;
  ygBolmeKur(bolme);
}

function ygBolmeOlustur(indeks) {
  const el = document.createElement("section");
  el.className = "yg-bolme";
  el.dataset.ygIndeks = String(indeks);
  el.setAttribute("aria-label", `Yan grafik ${indeks + 1}`);

  const grafikEl = document.createElement("div");
  grafikEl.className = "yg-grafik";

  const baslik = document.createElement("div");
  baslik.className = "yg-baslik";
  baslik.setAttribute("role", "group");
  baslik.setAttribute("aria-label", `Yan grafik ${indeks + 1} zaman dilimi`);
  const zdDugmeleri = YG_ZDLER.map((z) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "yg-zd";
    b.dataset.ygZd = z;
    b.textContent = z;
    b.setAttribute("aria-pressed", "false");
    dinle(b, "click", () => ygBolmeZdSec(indeks, z), YG_MODUL);
    baslik.appendChild(b);
    return b;
  });

  const utcEl = document.createElement("div");
  utcEl.className = "yg-utc";
  utcEl.dataset.saatAdi = "";
  utcEl.setAttribute("aria-hidden", "true");
  utcEl.textContent = pariteSaatAdi(durum.parite);

  const mesajEl = document.createElement("div");
  mesajEl.className = "yg-mesaj";
  mesajEl.hidden = true;

  const durumEl = document.createElement("div");
  durumEl.className = "yg-durum";
  durumEl.setAttribute("role", "status");
  durumEl.hidden = true;

  el.append(grafikEl, baslik, durumEl, utcEl, mesajEl);
  ygDurum.kap.appendChild(el);

  const yanGrafik = LWC.createChart(grafikEl, {
    autoSize: true,
    localization: { locale: "tr-TR", dateFormat: "dd.MM.yyyy", priceFormatter: fiyatBicimle },
    crosshair: { mode: LWC.CrosshairMode.Normal },
    rightPriceScale: { borderVisible: false },
    timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 5 },
  });
  const yanMumSerisi = yanGrafik.addSeries(LWC.CandlestickSeries, {
    borderVisible: false,
    priceFormat: fiyatSecenegi(),
  });
  yanMumSerisi.priceScale().applyOptions({ scaleMargins: { top: 0.12, bottom: 0.2 } });

  const yanHacimSerisi = yanGrafik.addSeries(LWC.HistogramSeries, {
    priceScaleId: "hacim",
    priceFormat: { type: "volume" },
    lastValueVisible: false,
    priceLineVisible: false,
  });
  yanHacimSerisi.priceScale().applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });

  const bolme = {
    indeks,
    zd: ygDurum.zd[indeks],
    el,
    grafikEl,
    zdDugmeleri,
    mesajEl,
    mesajMetin: "",
    durumEl,
    durumMetin: "",
    grafik: yanGrafik,
    mumSerisi: yanMumSerisi,
    hacimSerisi: yanHacimSerisi,
    parite: null,
    veriZd: null,
    dosyaYan: null,
    yan: null,
    son: -1,
    sonT: null,
    olusanT: null,
    sonOlusan: null,
    pencereBos: true,
    kusak: 0,
    canli: null,
    aktif: true,
  };

  ygBolmeCalistir(bolme, (b) => ygTemaBolme(b, renkler()));
  ygBolmeCalistir(bolme, ygKorUygula);
  ygBolmeCalistir(bolme, ygImlecBagla);
  ygZdDugmeleriYaz(bolme);
  return bolme;
}

// ─── 16c: kör mod ve artı imleci eşzamanı ───────────────────────────────────
// Kör seansta yan bölmenin ekseni ve imleç etiketi de tarihi gizler. Biçimleyiciler js/kor.js'ten gelir
// (korBicimleri), bölmenin o anki zaman dilimiyle çalışır; burada değiştirilmez, yalnız verilir.
function ygKorUygula(bolme) {
  if (typeof korBicimleri !== "function") return;
  const k = korBicimleri(() => bolme.zd);
  bolme.grafik.applyOptions({ localization: { timeFormatter: k.imlec } });
  bolme.grafik.timeScale().applyOptions({ tickMarkFormatter: k.eksen });
}

// Artı imleci: bir grafikte fare hangi anın üstündeyse öbürlerinde aynı anı içeren mumda dikey çizgi (fiyat
// çizgisi de aynı fiyatta). Programla konan imleç de olay yayabildiği için ygImlecYayiyor döngüyü keser.
let ygImlecYayiyor = false;
const ygKova = (t, zd) => zdKova(t, zd);
function ygImlecKoy(hedef, seri, zd, t, fiyat) {
  if (t == null || !Number.isFinite(fiyat)) {
    hedef.clearCrosshairPosition();
    return;
  }
  // Veri geçişinde veya boyut değişiminde hedefin görünür fiyat referansı henüz kurulmamış olabilir.
  // Kütüphane imleci yerleştirirken bu referansı ve zaman aralığını hazır kabul eder.
  const alan = hedef.paneSize();
  const zaman = hedef.timeScale();
  if (alan.width <= 0 || alan.height <= 0 || !zaman.getVisibleLogicalRange() ||
      !Number.isFinite(seri.priceToCoordinate(fiyat))) {
    hedef.clearCrosshairPosition();
    return;
  }
  hedef.setCrosshairPosition(fiyat, ygKova(t, zd), seri);
}
function ygImlecYay(kaynak, param, seri) {
  if (ygImlecYayiyor || !ygDurum.imlecEsle || ygDurum.alan.closest(".odak")) return;
  const t = typeof param?.time === "number" ? param.time : null;
  const fiyat = t != null && param.point ? seri.coordinateToPrice(param.point.y) : NaN;
  ygImlecYayiyor = true;
  try {
    if (kaynak !== grafik) guvenli(YG_MODUL, ygImlecKoy)(grafik, mumSerisi, ZD[durum.zd], t, fiyat);
    for (const b of ygDurum.bolmeler) {
      if (b.aktif && b.grafik !== kaynak) guvenli(YG_MODUL, ygImlecKoy)(b.grafik, b.mumSerisi, ZD[b.zd], t, fiyat);
    }
  } finally {
    ygImlecYayiyor = false;
  }
}
function ygImlecBagla(bolme) {
  bolme.grafik.subscribeCrosshairMove(guvenli(YG_MODUL, (p) => ygImlecYay(bolme.grafik, p, bolme.mumSerisi)));
}

function ygBolmeYokEt(bolme) {
  if (!bolme) return;
  bolme.aktif = false;
  bolme.kusak++;
  ygCanliKapat(bolme);
  guvenli(YG_MODUL, () => bolme.grafik?.remove())();
  bolme.el?.remove();
}

function ygDugmeYaz() {
  const b = ygDurum.dugme;
  if (!b) return;
  const dar = ygDarMi();
  const etkin = dar ? "tek" : ygDurum.duzen;
  b.innerHTML = YG_IKONLAR[etkin] || YG_IKONLAR.tek;
  b.classList.toggle("aktif", !dar && ygDurum.duzen !== "tek");
  b.dataset.ipucu = "Yerleşim";
  if (dar) {
    b.setAttribute("aria-disabled", "true");
    b.dataset.ek = "Yan bölmeler için en az 1100 px ekran genişliği gerekir";
  } else {
    b.removeAttribute("aria-disabled");
    b.dataset.ek = `Düzen: ${YG_DUZEN_BILGI[ygDurum.duzen].ad} (Tek, ikili ya da üçlü)`;
  }
}

function ygUygula(kur = true) {
  if (!ygDurum.alan || !ygDurum.kap) return;
  const hedef = ygHedefSayi();
  if (ygDurum.ayirac) ygDurum.ayirac.hidden = !hedef;
  if (hedef === 0) {
    ygDurum.alan.removeAttribute("data-yg");
    ygDurum.kap.hidden = true;
  } else {
    ygDurum.alan.dataset.yg = hedef === 1 ? "ikili" : "uclu";
    ygDurum.kap.hidden = false;
  }

  while (ygDurum.bolmeler.length > hedef) {
    ygBolmeYokEt(ygDurum.bolmeler.pop());
  }
  while (ygDurum.bolmeler.length < hedef) {
    const b = ygBolmeOlustur(ygDurum.bolmeler.length);
    ygDurum.bolmeler.push(b);
    if (kur && durum.mumlar) ygBolmeKur(b);
  }
  ygDugmeYaz();
  ygOlcekPlanla();
}

function ygDuzenSec(duzen) {
  if (!YG_DUZENLER.includes(duzen) || ygDurum.duzen === duzen) return;
  ygDurum.duzen = duzen;
  ygAyarYaz({ duzen });
  ygUygula(true);
}

function ygYerlesimUygula(ham, kaydet = true) {
  if (!ham || typeof ham !== "object") return;
  const yeniYon = ham.yon === "dikey" ? "dikey" : YG_VARSAYILAN.yon;
  const yeniOran = Number.isFinite(ham.anaOran) && ham.anaOran >= 35 && ham.anaOran <= 80
    ? Math.round(ham.anaOran) : YG_VARSAYILAN.anaOran;
  const yeniImlec = ham.imlecEsle !== false;
  const yeniOlcek = ham.olcekEsle === true;
  const olcekDegisti = ygDurum.olcekEsle !== yeniOlcek;

  ygDurum.yon = yeniYon;
  ygDurum.anaOran = yeniOran;
  ygDurum.imlecEsle = yeniImlec;
  ygDurum.olcekEsle = yeniOlcek;

  if (Array.isArray(ham.zd)) {
    for (let k = 0; k < 2; k++) {
      const z = ham.zd[k];
      if (!YG_ZDLER.includes(z) || ygDurum.zd[k] === z) continue;
      ygDurum.zd[k] = z;
      const bolme = ygDurum.bolmeler[k];
      if (bolme) {
        ygCanliKapat(bolme);
        bolme.zd = z;
        bolme.dosyaYan = null;
        bolme.yan = null;
        bolme.veriZd = null;
        ygBolmeKur(bolme);
      }
    }
  }

  if (YG_DUZENLER.includes(ham.duzen) && ygDurum.duzen !== ham.duzen) {
    ygDurum.duzen = ham.duzen;
    ygUygula(true);
  }

  if (ygDurum.alan) ygOlculeriYaz();

  if (!yeniImlec) {
    grafik.clearCrosshairPosition();
    for (const b of ygDurum.bolmeler) b.grafik.clearCrosshairPosition();
  }

  if (olcekDegisti) {
    const r = renkler();
    for (const b of ygDurum.bolmeler) {
      ygBolmeCalistir(b, (bolme) => {
        ygTemaBolme(bolme, r);
        if (!yeniOlcek) bolme.grafik.priceScale("right").setAutoScale(true);
      });
    }
  }
  ygOlcekPlanla();

  const degisiklik = { yon: yeniYon, anaOran: yeniOran, imlecEsle: yeniImlec, olcekEsle: yeniOlcek };
  if (kaydet) {
    ygAyarYaz(degisiklik);
  } else {
    const onceki = ayar.yerlesim;
    const kayit = onceki && typeof onceki === "object" && !Array.isArray(onceki) ? onceki : {};
    ayar.yerlesim = { ...kayit, ...degisiklik, duzen: ygDurum.duzen, zd: [...ygDurum.zd] };
  }
}

function ygMenuKur() {
  const liste = document.createElement("div");
  liste.id = "yerlesim-menu";
  liste.className = "yg-menu-liste";
  for (const d of YG_DUZENLER) {
    const bilgi = YG_DUZEN_BILGI[d];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "yg-secenek";
    btn.dataset.ygDuzen = d;
    btn.setAttribute("role", "menuitemradio");
    btn.setAttribute("aria-checked", String(ygDurum.duzen === d));
    btn.innerHTML =
      `${YG_IKONLAR[d]}<span>${bilgi.ad}</span><span class="yg-secenek-ek">${bilgi.ek}</span>`;
    dinle(btn, "click", () => {
      ygDuzenSec(d);
      if (typeof acilirKutu !== "undefined") acilirKutu.kapat();
      else if (ygDurum.yedekMenu) { ygDurum.yedekMenu.remove(); ygDurum.yedekMenu = null; }
    }, YG_MODUL);
    liste.appendChild(btn);
  }
  const ayarlar = document.createElement("div");
  ayarlar.className = "yg-menu-ayar";
  ayarlar.innerHTML = `<div class="yg-menu-satir"><span>Yön</span>
    <div class="secenekler yg-yon" role="radiogroup" aria-label="Grafik yönü">
      <input type="radio" class="secenek" name="yg-yon" value="yatay" aria-label="Yan yana">
      <input type="radio" class="secenek" name="yg-yon" value="dikey" aria-label="Üst üste">
    </div>
  </div>
    <label><input type="checkbox" class="yg-imlec-esle"> İmleçleri eşle</label>
    <label><input type="checkbox" class="yg-olcek-esle"> Fiyat ölçeklerini eşle</label>`;
  const yonler = ayarlar.querySelectorAll('input[name="yg-yon"]');
  for (const r of yonler) {
    r.checked = r.value === ygDurum.yon;
    dinle(r, "change", () => {
      if (!r.checked) return;
      ygDurum.yon = r.value;
      ygAyarYaz({ yon: r.value });
      ygOlculeriYaz();
    }, YG_MODUL);
  }
  for (const [sinif, alan] of [[".yg-imlec-esle", "imlecEsle"], [".yg-olcek-esle", "olcekEsle"]]) {
    const girdi = ayarlar.querySelector(sinif);
    girdi.checked = ygDurum[alan];
    dinle(girdi, "change", () => {
      ygDurum[alan] = girdi.checked;
      ygAyarYaz({ [alan]: girdi.checked });
      if (alan === "imlecEsle" && !girdi.checked) {
        grafik.clearCrosshairPosition();
        for (const b of ygDurum.bolmeler) b.grafik.clearCrosshairPosition();
      }
      if (alan === "olcekEsle") {
        for (const b of ygDurum.bolmeler) {
          ygTemaBolme(b, renkler());
          if (!girdi.checked) b.grafik.priceScale("right").setAutoScale(true);
        }
        ygOlcekPlanla();
      }
    }, YG_MODUL);
  }
  liste.append(ayarlar);
  return liste;
}

function ygDugmeTikla() {
  if (ygDarMi()) {
    bildir("Yan bölmeler için en az 1100 px ekran genişliği gerekir.", "info");
    return;
  }
  const b = ygDurum.dugme;
  if (!b) return;
  if (typeof acilirKutu !== "undefined") {
    const acildi = acilirKutu.ac(b, ygMenuKur(), {
      hiza: "sag",
      yon: "alt",
      sinif: "yg-menu",
      etiket: "Yerleşim",
      rol: "menu",
      kapaninca: () => b.setAttribute("aria-expanded", "false"),
    });
    b.setAttribute("aria-expanded", String(!!acildi));
    return;
  }
  if (ygDurum.yedekMenu) {
    ygDurum.yedekMenu.remove();
    ygDurum.yedekMenu = null;
    b.setAttribute("aria-expanded", "false");
    return;
  }
  const m = ygMenuKur();
  m.classList.add("yg-menu");
  const r = b.getBoundingClientRect();
  m.style.cssText = `position:fixed;top:${r.bottom + 4}px;right:${Math.max(4, innerWidth - r.right)}px;z-index:45;background:var(--m-panel);border:1px solid var(--m-cizgi);border-radius:var(--m-kose-kutu);`;
  document.body.appendChild(m);
  ygDurum.yedekMenu = m;
  b.setAttribute("aria-expanded", "true");
}

function ygKurulum() {
  if (ygDarMi()) return;
  for (const b of ygDurum.bolmeler) ygBolmeKur(b);
  ygOlcekPlanla();
}

function ygGuncelle() {
  if (ygDarMi()) return;
  for (const b of ygDurum.bolmeler) ygBolmeCalistir(b, ygBolmeGuncelle);
  ygOlcekPlanla();
}

function ygTema(r) {
  const renk = r || renkler();
  for (const b of ygDurum.bolmeler) {
    ygBolmeCalistir(b, (bolme) => {
      ygTemaBolme(bolme, renk);
      ygHacimYenile(bolme, renk);
    });
  }
  ygOlcekPlanla();
}

const ygOlcekKare = kareBirlestir(YG_MODUL, () => {
  if (!ygDurum.olcekEsle || !ygDurum.bolmeler.length || ygDurum.alan?.closest(".odak")) return;
  const aralik = grafik.priceScale("right").getVisibleRange();
  if (!aralik || !Number.isFinite(aralik.from) || !Number.isFinite(aralik.to) || aralik.from >= aralik.to) return;
  for (const b of ygDurum.bolmeler) {
    if (b.pencereBos) continue;
    const olcek = b.grafik.priceScale("right");
    const mevcut = olcek.getVisibleRange();
    if (olcek.options().autoScale || mevcut?.from !== aralik.from || mevcut?.to !== aralik.to) olcek.setVisibleRange(aralik);
  }
});
function ygOlcekPlanla() {
  if (ygDurum.olcekEsle && ygDurum.bolmeler.length) ygOlcekKare();
}

function ygOlculeriYaz() {
  ygDurum.alan.dataset.ygYon = ygDurum.yon;
  ygDurum.alan.style.setProperty("--yg-ana-pay", ygDurum.anaOran + "%");
  const ayirac = ygDurum.ayirac;
  if (!ayirac) return;
  ayirac.setAttribute("aria-orientation", ygDurum.yon === "dikey" ? "horizontal" : "vertical");
  ayirac.setAttribute("aria-valuenow", String(ygDurum.anaOran));
}

function ygOranYaz(deger, kaydet = false) {
  const oran = Math.max(35, Math.min(80, Math.round(deger)));
  if (oran !== ygDurum.anaOran) {
    ygDurum.anaOran = oran;
    ygOlculeriYaz();
  }
  if (kaydet) ygAyarYaz({ anaOran: oran });
}

function ygAyiracKur() {
  const ayirac = ygDurum.ayirac = $("#yg-ayirac");
  if (!ayirac) return;
  let surukleme = null;
  dinle(ayirac, "pointerdown", (e) => {
    if (e.button !== 0 || surukleme) return;
    const dikey = ygDurum.yon === "dikey", r = ygDurum.alan.getBoundingClientRect();
    const boyut = dikey ? r.height : r.width;
    if (!boyut) return;
    ayirac.setPointerCapture(e.pointerId);
    surukleme = { id: e.pointerId, dikey, boyut, bas: dikey ? e.clientY : e.clientX, oran: ygDurum.anaOran };
  }, YG_MODUL);
  dinle(ayirac, "pointermove", (e) => {
    if (surukleme?.id !== e.pointerId) return;
    const konum = surukleme.dikey ? e.clientY : e.clientX;
    ygOranYaz(surukleme.oran + 100 * (konum - surukleme.bas) / surukleme.boyut);
  }, YG_MODUL);
  dinle(ayirac, "lostpointercapture", (e) => {
    if (surukleme?.id !== e.pointerId) return;
    if (surukleme.oran !== ygDurum.anaOran) ygOranYaz(ygDurum.anaOran, true);
    surukleme = null;
  }, YG_MODUL);
  dinle(ayirac, "dblclick", () => ygOranYaz(YG_VARSAYILAN.anaOran, true), YG_MODUL);
  dinle(ayirac, "keydown", (e) => {
    const tuslar = ygDurum.yon === "dikey" ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];
    const i = tuslar.indexOf(e.key);
    if (i < 0 && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    e.stopPropagation();
    const oran = e.key === "Home" ? 35 : e.key === "End" ? 80 : ygDurum.anaOran + (i === 0 ? -2 : 2);
    ygOranYaz(oran, true);
  }, YG_MODUL);
}

function ygBoyutDegisti() {
  const dar = ygDarMi();
  if (dar === ygDurum.dar) return;
  ygDurum.dar = dar;
  if (dar && typeof acilirKutu !== "undefined" && acilirKutu.capa === ygDurum.dugme) {
    acilirKutu.kapat();
  }
  ygUygula(true);
}

(function ygBaslat() {
  ygDurum.alan = $("#grafik-alan");
  ygDurum.kap = $("#yan-bolmeler");
  Object.assign(ygDurum, ygAyarOku());
  ygDurum.dar = ygDarMi();
  ygAyiracKur();
  if (ygDurum.alan) ygOlculeriYaz();

  const ustAraclar = $("#ust-araclar");
  if (ustAraclar) {
    ustAraclar.insertAdjacentHTML(
      "beforeend",
      '<button id="yerlesim-dugme" type="button" class="d kare yg-dugme" aria-haspopup="menu" aria-expanded="false" aria-label="Yerleşim"></button>',
    );
    ygDurum.dugme = $("#yerlesim-dugme");
    dinle(ygDurum.dugme, "click", ygDugmeTikla, YG_MODUL);
  }

  olay.dinle("kurulum", ygKurulum, YG_MODUL);
  olay.dinle("mum", ygGuncelle, YG_MODUL);
  olay.dinle("sonMum", ygGuncelle, YG_MODUL);
  olay.dinle("tema", ygTema, YG_MODUL);
  // 16c: kör açılıp kapanınca bölmeler biçimleyicileri yeniden alır ve eksik mesajını kör duruma uyarlar.
  olay.dinle("kor", () => {
    for (const b of ygDurum.bolmeler) {
      ygBolmeCalistir(b, ygKorUygula);
      if (b.pencereBos && (b.mesajMetin === "Bu tarihte bu zaman diliminin verisi yok" || b.mesajMetin === "Bu bölmede veri yok")) {
        ygMesajYaz(b, ygEksikMesaji(b));
      }
    }
  }, YG_MODUL);
  // Ana grafikten bölmelere imleç; bölme yoksa iş yapmaz.
  grafik.subscribeCrosshairMove(guvenli(YG_MODUL, (p) => { if (ygDurum.bolmeler.length) ygImlecYay(grafik, p, mumSerisi); }));
  grafik.timeScale().subscribeVisibleLogicalRangeChange(guvenli(YG_MODUL, ygOlcekPlanla));
  dinle("#grafik", "wheel", ygOlcekPlanla, YG_MODUL, { passive: true });
  dinle("#grafik", "pointermove", (e) => { if (e.buttons) ygOlcekPlanla(); }, YG_MODUL, { passive: true });
  dinle("#grafik", "dblclick", ygOlcekPlanla, YG_MODUL);
  dinle(window, "resize", ygBoyutDegisti, YG_MODUL);

  ygUygula(true);
})();

modulHazir("yan-grafik");
