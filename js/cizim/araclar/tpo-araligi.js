"use strict";

// Sabit aralık Market Profile (TPO): seçilen ZAMAN aralığının TPO profili. Hacim profili aracının (hacim-araligi.js)
// eşi: iki tıkla (ya da sürükle-bırakla) iki mum seçilir; profil aralığın sol kenarından sağa, periyot başına bir
// kutu (ya da harf) olarak çizilir. POC düz, VAH / VAL kesikli çizgiyle aralık boyunca (istenirse sağa uzar); sol
// kenarda aralığın ilk saatinin (IB) dikey çubuğu, açılış ve son kapanış çentikleri.
//
// Hesap js/hesap/market-profili.js'te (saf: mpPeriyotlar, mpProfil). Periyotlar aralığın başından sayılır (ilk harf
// A = seçilen ilk mumun açılışı). Satır adımı aralığın kendi fiyat aralığından seçilir (aralık / satır, yuvarlak
// sayıya). Kaynak mumlar göstergeyle aynı kuralla (mpKaynak, js/gosterge/market-profili.js): periyottan uzun
// olmayan en kaba dilim; yoksa ince veri hpVeri ile istenir, gelene kadar grafiğin mumları kullanılır.
// Çubukları göstergenin ortak mpSatirlariCiz'i çizer: aynı görsel dil.
//
// Geleceği gizleme: replay açıkken yalnız KAPANIŞI replay saatinden sonra olmayan mumlar girer (mpPeriyotlar'ın
// kesimi). Sağ ucu gelecekte olan aralık replay saatinde kesilir, mum açıldıkça büyür (adım da o ana kadarki
// aralıktan seçildiği için profil büyürken satırlar oynayabilir; gelecek yine görünmez).
//
// Çizim nesnesi: { id, tur: "tpo-araligi", n: [{ t, p }, { t, p }], sure, stil? }: hacim-araligi ile aynı biçim
// (n[].t seçilen iki mumun açılışı, sure sağdaki mumun süresi; aralık [soldaki açılış, sağdaki kapanış]).
// Ortak kapsama bıraktığı adlar ta / TA_ ile başlar.

const TA_TUR = "tpo-araligi";
const TA_PERIYOTLAR = [[1800, "30m"], [3600, "1h"], [14400, "4h"]];
const TA_GORUNUMLER = [["blok", "Blok"], ["harf", "Harf"]];
const TA_SATIRLAR = [20, 30, 50, 80];
const TA_SINIR = { degerAlani: [10, 100] };
const TA_VARSAYILAN = {
  renk: "var(--m-gosterge-1)", dolguSaydamlik: 0.5, poc: "var(--m-uyari)", deger: "var(--m-gosterge-1)", ibRenk: "var(--m-gosterge-2)",
  periyot: 1800, satir: 30, degerAlani: 70, gorunum: "blok", ib: true, uzat: false, etiket: true,
};
const TA_DIS_ORANI = 0.4;
const TA_YAZI = `11px ${YAZI_TIPI}`;

const taRenk = (renk, yedek) => (/^#[0-9a-f]{6}$/i.test(String(renk ?? "").trim()) ? String(renk).trim() : temaRengi(yedek));
const taIcinde = (liste, v, d) => (liste.some((x) => (Array.isArray(x) ? x[0] : x) === v) ? v : d);

// Stildeki ayarın geçerli hâli (depodaki bozuk değer varsayılana döner).
function taAyar(stil) {
  const va = Number(stil.degerAlani), opaklik = Number(stil.dolguSaydamlik);
  return {
    periyot: taIcinde(TA_PERIYOTLAR, stil.periyot, TA_VARSAYILAN.periyot),
    satir: taIcinde(TA_SATIRLAR, stil.satir, TA_VARSAYILAN.satir),
    degerAlani: Number.isFinite(va) && va >= TA_SINIR.degerAlani[0] && va <= TA_SINIR.degerAlani[1] ? va : TA_VARSAYILAN.degerAlani,
    gorunum: taIcinde(TA_GORUNUMLER, stil.gorunum, TA_VARSAYILAN.gorunum),
    opaklik: Number.isFinite(opaklik) ? Math.max(0, Math.min(1, opaklik)) : TA_VARSAYILAN.dolguSaydamlik,
  };
}

// ─── Aralık (hacim-araligi ile aynı kural) ───────────────────────────────────
const taSure = (c) => (Number.isFinite(c.sure) && c.sure > 0 ? c.sure : ZD[durum.zd]);
function taAralik(c) {
  const iSol = c.n[0].t <= c.n[1].t ? 0 : 1;
  return { iSol, t0: c.n[iSol].t, t1: c.n[1 - iSol].t + taSure(c) };
}
const taX = (t) => diziX(zamandanDizi(t) - 0.5);

// ─── Profil (önbellekli) ─────────────────────────────────────────────────────
const taBellek = new Map();      // çizim id → { anahtar, t0, t1, profil, zd, bekliyor }
let taHesapSayisi = 0;

// [t0, t1] aralığının TPO profili. Saf hesaba verilen her şey burada seçilir: kaynak dilim, kesim, satır adımı.
function taProfil(t0, t1, a) {
  const m = durum.mumlar, kendi = durum.zd;
  const kesim = durum.replay ? replaySaati() : Infinity;
  const son = Math.min(t1, m[m.length - 1][0] + ZD[kendi], kesim);
  const k = mpKaynak(a.periyot);
  let kaynak = { mumlar: m, sure: ZD[kendi], zd: kendi };
  if (k.mumlar) {
    // İnce veri aralığı kapsamıyorsa (15m dosyası daha kısa, canlıda son mumlar) grafiğin mumları kullanılır.
    const x = k.mumlar;
    if (x.length && x[0][0] <= Math.max(t0, m[0][0]) && x[x.length - 1][0] + k.sure > son - ZD[kendi]) kaynak = k;
  }
  const { periyot, liste } = mpPeriyotlar(kaynak.mumlar, kaynak.sure, t0, t1, a.periyot, kesim);
  const ar = mpAralik(liste);
  let adim = ar ? mpYuvarlakAdim((ar.yuksek - ar.dusuk) / a.satir) : 0;
  if (!(adim > 0) && ar) adim = mpYuvarlakAdim(Math.abs(ar.yuksek) * 0.001) || 1;
  const profil = mpProfil(liste, periyot, adim, { degerAlani: a.degerAlani / 100 });
  return { profil, zd: kaynak.zd, bekliyor: k.bekliyor };
}

function taHesapla(c, stil = cizimStili(c)) {
  const { t0, t1 } = taAralik(c), a = taAyar(stil);
  const anahtar = [durum.parite, durum.zd, t0, t1, a.periyot, a.satir, a.degerAlani, hpVeri.surum, durum.mumlar.length,
    durum.replay ? replaySaati() : "canli"].join("|");
  let o = taBellek.get(c.id);
  if (o && o.anahtar === anahtar) return o;
  const s = taProfil(t0, t1, a);
  taHesapSayisi++;
  o = { anahtar, t0, t1, profil: s.profil, zd: s.zd, bekliyor: s.bekliyor };
  taBellek.set(c.id, o);
  return o;
}
const taSonuc = (c) => taHesapla(c);

// Çizimin ekrandaki kutusu: { sol, sag, ust, alt, iSol, profil }. Profil boşsa iki noktanın fiyatları arası.
function taKutu(c, stil) {
  const a = taAralik(c), xs = taX(a.t0), xe = taX(a.t1);
  if (xs == null || xe == null) return null;
  const sol = Math.round(Math.min(xs, xe)), sag = Math.max(sol + 2, Math.round(Math.max(xs, xe)));
  const p = taHesapla(c, stil).profil, dolu = p.satirSayisi > 0;
  let y1 = yHesapla(dolu ? p.yuksek : c.n[0].p), y2 = yHesapla(dolu ? p.dusuk : c.n[1].p);
  if (y1 == null || y2 == null) return null;
  if (Math.abs(y1 - y2) < 24) { const orta = (y1 + y2) / 2; y1 = orta - 12; y2 = orta + 12; }
  return { sol, sag, ust: Math.round(Math.min(y1, y2)), alt: Math.round(Math.max(y1, y2)), iSol: a.iSol, profil: dolu ? p : null };
}

if (typeof hpVeri !== "object" || typeof mpSatirlariCiz !== "function" || typeof mpKaynak !== "function" || typeof mpProfil !== "function") {
  // Ortak parçalar js/gosterge/hacim-profili.js, js/gosterge/market-profili.js ve js/hesap/market-profili.js'te.
  console.warn(`[${TA_TUR}] market profile dosyaları yüklenmemiş; sabit aralık market profile aracı yok.`);
} else {
  cizim.turEkle(TA_TUR, {
    ad: "Market profile",
    aracAdi: "Market profile (sabit aralık)",
    ikon: '<path d="M3.5 3v14M16.5 3v14" stroke="currentColor" stroke-width="1.1" stroke-dasharray="2 2"/><path d="M5 5h2M5 8h2m1 0h2M5 11h2m1 0h2m1 0h2M5 14h2m1 0h2" stroke="currentColor" stroke-width="2"/>',
    tus: "U",
    kategori: "olcum", bolum: "Hacim", sira: 61,
    ipucuEk: "İki mum seç: aradaki TPO profili · Çift tık: ayarlar",
    nokta: 2,
    varsayilanStil: TA_VARSAYILAN,
    stilAlanlari: [
      { alan: "renk", tip: "dolgu", ad: "TPO", saydamlik: "dolguSaydamlik" },
      { alan: "poc", tip: "renk", ad: "POC" },
      { alan: "uzat", tip: "anahtar", ad: "Çizgileri sağa uzat", ikon: typeof HA_IKON_UZAT === "string" ? HA_IKON_UZAT : undefined },
    ],
    tutamaklar(c) {
      const k = taAralik(c), p = taHesapla(c).profil;
      const fiyat = p.satirSayisi ? (p.dusuk + p.yuksek) / 2 : (c.n[0].p + c.n[1].p) / 2;
      const ilk = Math.floor(zamandanDizi(k.t0) + 1e-9), son = Math.max(ilk, Math.ceil(zamandanDizi(k.t1) - 1e-9) - 1);
      return [
        { ti: k.iSol, pi: null, t: dizidenZamana(ilk), p: fiyat },
        { ti: 1 - k.iSol, pi: null, t: dizidenZamana(son), p: fiyat },
      ];
    },
    ciz(ctx, c, boyut, secili, stil) {
      const k = taKutu(c, stil);
      if (!k || k.sol > boyut.width || (k.sag < 0 && !stil.uzat)) return;
      const a = taAyar(stil), vurgulu = secili || cizim.uzerinde === c.id;
      const renk = taRenk(stil.renk, TA_VARSAYILAN.renk);
      ctx.fillStyle = cizimRgba(renk, vurgulu ? 0.09 : 0.04);
      ctx.fillRect(k.sol, k.ust, k.sag - k.sol, k.alt - k.ust);
      if (vurgulu || !k.profil) {
        ctx.strokeStyle = cizimRgba(renk, 0.6); ctx.lineWidth = 1; ctx.setLineDash(k.profil ? [] : [4, 3]);
        ctx.beginPath();
        for (const x of [k.sol, k.sag]) { ctx.moveTo(cizimKeskinX(x), k.ust); ctx.lineTo(cizimKeskinX(x), k.alt); }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.font = TA_YAZI;
      const p = k.profil;
      if (!p) {
        ctx.fillStyle = cizimRgba(renk, 0.9); ctx.textAlign = "left"; ctx.textBaseline = "top";
        if (k.sag - k.sol > 60) ctx.fillText("mum yok", k.sol + 5, k.ust + 4);
        return;
      }
      // TPO kutuları: en uzun satır (POC) aralığın %90'ına sığar; kutu en çok 8 (harfte 11) piksel.
      const W = k.sag - k.sol, en = p.tpo[p.pocSatir] || 1, harfli = a.gorunum === "harf";
      const cw = Math.min(harfli ? 11 : 8, (W * 0.9) / en);
      const pocRenk = taRenk(stil.poc, TA_VARSAYILAN.poc), degerRenk = taRenk(stil.deger, TA_VARSAYILAN.deger);
      mpSatirlariCiz(ctx, p, {
        x0: k.sol + 2, cw, harfli, yukseklik: boyut.height,
        renk: {
          ic: cizimRgba(renk, a.opaklik), dis: cizimRgba(renk, a.opaklik * TA_DIS_ORANI), poc: cizimRgba(pocRenk, Math.min(1, a.opaklik + 0.15)),
          harfIc: renk, harfDis: cizimRgba(renk, 0.55), harfPoc: pocRenk,
        },
      });
      // IB (ilk saat): sol kenarda dikey çubuk.
      if (stil.ib !== false && p.ibYuksek != null) {
        const yu = yHesapla(p.ibYuksek), ya = yHesapla(p.ibDusuk);
        if (yu != null && ya != null) {
          ctx.fillStyle = taRenk(stil.ibRenk, TA_VARSAYILAN.ibRenk);
          ctx.fillRect(k.sol - 3, Math.round(yu), 2, Math.max(1, Math.round(ya - yu)));
        }
      }
      // Açılış (solda) ve son kapanış (TPO'ların sağında) çentikleri.
      ctx.strokeStyle = renkler().anaYazi; ctx.lineWidth = 2;
      const centik = (fiyat, xa, xb) => {
        const yy = yHesapla(fiyat);
        if (yy == null) return;
        ctx.beginPath(); ctx.moveTo(xa, Math.round(yy)); ctx.lineTo(xb, Math.round(yy)); ctx.stroke();
      };
      centik(p.acilis, k.sol - 9, k.sol - 4);
      const kapX = k.sol + 2 + en * cw;
      centik(p.kapanis, kapX + 2, kapX + 7);
      // POC (düz), VAH / VAL (kesikli): aralık boyunca ya da sağ kenara kadar.
      const son = stil.uzat ? Math.round(boyut.width) : k.sag;
      const yazilan = [];
      for (const [ad, fiyat, cizgiRenk, kesik] of [["POC", p.poc, pocRenk, false], ["VAH", p.vah, degerRenk, true], ["VAL", p.val, degerRenk, true]]) {
        const yy = yHesapla(fiyat);
        if (yy == null) continue;
        const kal = kesik ? 1 : secili ? 2 : 1.5, y = cizimKeskinY(yy, kal);
        ctx.strokeStyle = cizgiRenk; ctx.lineWidth = kal; ctx.setLineDash(kesik ? [6, 4] : []);
        ctx.beginPath(); ctx.moveTo(k.sol, y); ctx.lineTo(son, y); ctx.stroke();
        if (stil.etiket === false || yazilan.some((v) => Math.abs(v - y) < 13)) continue;
        ctx.font = TA_YAZI;
        const yazi = `${ad} ${fiyatYaz(fiyat)}`, w = ctx.measureText(yazi).width;
        const disarida = !stil.uzat && son + 5 + w <= boyut.width;
        ctx.fillStyle = cizgiRenk;
        ctx.textAlign = disarida ? "left" : "right";
        ctx.textBaseline = disarida ? "middle" : "bottom";
        const yx = disarida ? son + 5 : son - 4, yy2 = disarida ? y : y - kal / 2 - 2;
        ctx.setLineDash([]); ctx.lineJoin = "round"; ctx.lineWidth = 3; ctx.strokeStyle = cizimRgba(renkler().zemin, 0.85);
        ctx.strokeText(yazi, yx, yy2);
        ctx.fillText(yazi, yx, yy2);
        yazilan.push(y);
      }
      ctx.setLineDash([]);
    },
    isabet(c, x, y) {
      const k = taKutu(c);
      if (!k || y < k.ust - YAKINLIK || y > k.alt + YAKINLIK || x < k.sol - YAKINLIK || x > k.sag + YAKINLIK) return null;
      const ic = Math.min(YAKINLIK, (k.sag - k.sol) / 4);
      if (x <= k.sol + ic) return { ti: k.iSol, pi: null };
      if (x >= k.sag - ic) return { ti: 1 - k.iSol, pi: null };
      return "govde";
    },
    surukleSonrasi(c) {
      const s = cizim.surukle;
      if (!s || s.c !== c || s.tutamak === "govde" || s.tutamak?.ti == null) return;
      if (s.taSure === undefined) s.taSure = taSure(c);
      const ti = s.tutamak.ti, fark = c.n[ti].t - c.n[1 - ti].t;
      const sagda = fark > 0 || (fark === 0 && s.kopya[ti].t >= s.kopya[1 - ti].t);
      c.sure = sagda ? ZD[durum.zd] : s.taSure;
    },
    eksen(c) {
      if (cizim.secili !== c.id) return null;
      const p = taHesapla(c).profil, stil = cizimStili(c);
      if (!p.satirSayisi) return null;
      const deger = taRenk(stil.deger, TA_VARSAYILAN.deger);
      return [{ p: p.vah, renk: deger }, { p: p.val, renk: deger }, { p: p.poc, renk: taRenk(stil.poc, TA_VARSAYILAN.poc) }];
    },
    silinince: (c) => taBellek.delete(c.id),
    ayarlar: (c) => taAyarAc(c),
  });

  hpVeri.yuklenince(() => { if (durum.mumlar) cizimKatmani.guncelle(); }, TA_TUR);
}

// Yeni biten çizime sağdaki mumun süresi yazılır: aralık bundan sonra zaman diliminden bağımsızdır.
olay.dinle("cizim", () => {
  if (!durum.mumlar) return;
  let degisti = false;
  for (const c of cizimler()) {
    if (c.tur !== TA_TUR || (Number.isFinite(c.sure) && c.sure > 0)) continue;
    c.sure = ZD[durum.zd];
    degisti = true;
  }
  if (degisti) cizimKaydet();
}, TA_TUR);

// ─── Ayar penceresi ──────────────────────────────────────────────────────────
// Çizime çift tık ve çubuktaki dişli: o çizimin ayarı. Araç düğmesine çift tık: seçili bir TPO çizimi varsa onun,
// yoksa yeni çizimlerin başlayacağı varsayılan (ayar.stil["tpo-araligi"]). Her değişiklik anında uygulanır.
let taAcikPencere = null;

function taAyarAc(istenen) {
  if (typeof pencere !== "object" || typeof onayKutusu !== "function") { bildir("Ayar penceresi açılamadı: bileşenler yüklenmemiş.", "warning"); return; }
  const secili = seciliCizim();
  const c = istenen?.tur === TA_TUR ? istenen : secili?.tur === TA_TUR ? secili : null;
  const oku = () => (c ? cizimStili(c) : { ...turVarsayilanStili(TA_TUR), ...stilNesnesi(stilNesnesi(ayar.stil)?.[TA_TUR]) });
  const yaz = (d) => { if (c) stilYaz(c, d); else varsayilanStilYaz(TA_TUR, { ...oku(), ...d }); bilgiYaz(); };
  const stil = oku(), a = taAyar(stil);
  const isaretle = (el, ad) => { el.dataset.ta = ad; return el; };
  const satir = (...ogeler) => blOge("div", "bl-satir", null, ogeler);
  const etiket = (yazi) => blOge("span", "bl-etiket", { yazi });
  const onay = (alan, yazi) => isaretle(onayKutusu({ deger: stil[alan] !== false && !!stil[alan], yazi, degisince: (v) => yaz({ [alan]: v }) }), alan);
  const liste = (alan, secenekler, baslik) => isaretle(secimListesi({ deger: a[alan], baslik,
    secenekler: secenekler.map((x) => (Array.isArray(x) ? { deger: x[0], yazi: x[1] } : { deger: x, yazi: String(x) })), degisince: (v) => yaz({ [alan]: v }) }), alan);

  const bilgi = blOge("div", "bl-not hp-pencere-bilgi");
  function bilgiYaz() {
    if (!c) { bilgi.textContent = "Yeni market profile çizimleri bu ayarla başlar; kendi ayarı olmayan çizimler de bunu izler."; return; }
    const s = taSonuc(c), p = s.profil, f = (x) => fiyatYaz(x);
    bilgi.textContent = !p.satirSayisi ? "Aralıkta kapanmış mum yok."
      : `${p.periyotSayisi} periyot (${s.zd} mumlarından) · POC ${f(p.poc)} · VA ${f(p.val)} – ${f(p.vah)}`
        + (durum.replay && s.t1 > replaySaati() ? " · aralık replay saatinde kesildi, mum açıldıkça büyür" : "") + (s.bekliyor ? " · ince veri yükleniyor…" : "");
  }
  bilgiYaz();

  const icerik = blOge("div", "hp-pencere", null, [
    satir(etiket("Periyot"), liste("periyot", TA_PERIYOTLAR, "Bir harfin (TPO) süresi")),
    satir(etiket("Satır sayısı"), liste("satir", TA_SATIRLAR, "Aralığın fiyat genişliği yaklaşık bu kadar satıra bölünür")),
    satir(etiket("Değer alanı (%)"), isaretle(sayiKutusu({ deger: a.degerAlani, adim: 5, min: TA_SINIR.degerAlani[0], max: TA_SINIR.degerAlani[1], genislik: 84,
      baslik: "POC'un çevresinde TPO'ların bu kadarını taşıyan alan", degisince: (v) => yaz({ degerAlani: v }) }), "degerAlani")),
    satir(etiket("Görünüm"), liste("gorunum", TA_GORUNUMLER, "Harfler yakınlaşınca görünür; uzakta kutu çizilir")),
    blOge("div", "bl-ayrac"),
    satir(onay("ib", "İlk saati (IB) göster"), blOge("span", "bl-esnek"),
      isaretle(renkDugmesi({ renk: taRenk(stil.ibRenk, TA_VARSAYILAN.ibRenk), baslik: "IB çubuğunun rengi", degisince: (r) => yaz({ ibRenk: r }) }), "ibRenk")),
    satir(etiket("VAH / VAL çizgisi"), isaretle(renkDugmesi({ renk: taRenk(stil.deger, TA_VARSAYILAN.deger), baslik: "VAH / VAL çizgisinin rengi", degisince: (r) => yaz({ deger: r }) }), "deger")),
    satir(onay("uzat", "Çizgileri sağa uzat")),
    satir(onay("etiket", "Fiyat etiketleri (POC, VAH, VAL)")),
    bilgi,
  ]);
  const p = pencere.ac({
    baslik: c ? "Market profile" : "Market profile · varsayılan ayar",
    genislik: 340,
    icerik,
    altSag: isaretle(yaziDugme({ yazi: "Tamam", birincil: true, tikla: () => p.kapat() }), "tamam"),
    kapaninca() { if (taAcikPencere === p) taAcikPencere = null; },
  });
  p.el.classList.add("ta-pencere");
  p.el.dataset.taHedef = c ? "cizim" : "varsayilan";
  taAcikPencere = p;
  return p;
}

olay.dinle("kurulum", () => {
  taBellek.clear();
  if (taAcikPencere) taAcikPencere.kapat();
}, TA_TUR);

modulHazir("tpo-araligi");
