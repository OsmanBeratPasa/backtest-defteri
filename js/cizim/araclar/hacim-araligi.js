"use strict";

// Sabit aralık hacim profili: seçilen ZAMAN aralığındaki mumların hacminin fiyatlara dağılımı. İki tıkla (ya da
// sürükle-bırakla) iki mum seçilir; profil o aralığın içine, sol kenardan sağa yatay çubuklarla çizilir (değer
// alanının içi belirgin, dışı soluk). POC düz, VAH ve VAL kesikli çizgiyle aralık boyunca (istenirse sağa uzar).
//
// Hesap js/hesap/hacim-profili.js'te (saf); hangi mumların gireceği, ince dilim verisi ve GELECEĞİ GİZLEME
// js/gosterge/hacim-profili.js'teki ortak hpVeri.profil'de: replay açıkken profile yalnızca kapanışı replay
// saatinden sonra olmayan mumlar girer (alt dilimde de). Sağ ucu gelecekte olan aralık replay saatinde kesilir,
// mum açıldıkça büyür. Çubukları da ortak hpSatirlariCiz çizer: gösterge ile aynı görsel dil.
//
// Çizim nesnesi: { id, tur: "hacim-araligi", n: [{ t, p }, { t, p }], sure, stil? }
//   n[].t   seçilen iki mumun açılış zamanı (sıra önemsiz: soldaki = küçük olan). n[].p kullanılmaz (boş aralığın
//           kutusu dışında): profilin fiyat aralığı mumlardan gelir.
//   sure    sağdaki mumun süresi (saniye): aralık [soldaki mumun açılışı, sağdaki mumun KAPANIŞI]. Çizildiği
//           zaman diliminin mum süresidir; saklandığı için zaman dilimi değişince aralık aynı kalır (4h'te seçilen
//           son mum 15m'de 16 mum olarak yine içeridedir). Sağ uç başka bir dilimde taşınırsa o dilimin süresi olur.
// Ortak kapsama bıraktığı adlar ha / HA_ ile başlar.

const HA_TUR = "hacim-araligi";
const HA_SATIRLAR = [24, 48, 96, 150];
const HA_SINIR = { degerAlani: [10, 100], genislik: [10, 100] };
// Renkler göstergeyle aynı (Masa: alış --m-gosterge-1, satış --m-gosterge-2, POC --m-uyari; temaya göre).
// genislik: en uzun çubuğun (POC) aralığın
// genişliğine oranı (%). dolguSaydamlik: değer alanının içindeki çubukların opaklığı; dışı bunun HA_DIS_ORANI katı.
const HA_VARSAYILAN = {
  renk: "var(--m-gosterge-1)", dolguSaydamlik: 0.4, poc: "var(--m-uyari)", deger: "var(--m-gosterge-1)", satis: "var(--m-gosterge-2)",
  satir: 24, degerAlani: 70, genislik: 70, ayrim: true, uzat: false, etiket: true,
};
const HA_DIS_ORANI = 0.36;
const HA_YAZI = `11px ${YAZI_TIPI}`;
const HA_IKON_UZAT = '<path d="M3.5 6h6M3.5 14h6" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.5 2"/><path d="M3.5 10h13m-2.8-2.8L16.5 10l-2.8 2.8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';

// "#rrggbb" değilse yedek renk (depodaki bozuk stil çizimi düşürmesin).
const haRenk = (renk, yedek) => (/^#[0-9a-f]{6}$/i.test(String(renk ?? "").trim()) ? String(renk).trim() : temaRengi(yedek));

// Stildeki ayarın geçerli hâli (depodaki bozuk değer varsayılana döner).
function haAyar(stil) {
  const sayi = (ad) => (Number.isFinite(stil[ad]) && stil[ad] >= HA_SINIR[ad][0] && stil[ad] <= HA_SINIR[ad][1] ? stil[ad] : HA_VARSAYILAN[ad]);
  const opaklik = Number(stil.dolguSaydamlik);
  return {
    satir: HA_SATIRLAR.includes(stil.satir) ? stil.satir : HA_VARSAYILAN.satir,
    degerAlani: sayi("degerAlani"), genislik: sayi("genislik"),
    opaklik: Number.isFinite(opaklik) ? Math.max(0, Math.min(1, opaklik)) : HA_VARSAYILAN.dolguSaydamlik,
  };
}

// ─── Aralık ──────────────────────────────────────────────────────────────────
const haSure = (c) => (Number.isFinite(c.sure) && c.sure > 0 ? c.sure : ZD[durum.zd]);
// { iSol, t0, t1 }: soldaki noktanın sırası, aralığın başı (soldaki mumun açılışı) ve sonu (sağdaki mumun kapanışı).
function haAralik(c) {
  const iSol = c.n[0].t <= c.n[1].t ? 0 : 1;
  return { iSol, t0: c.n[iSol].t, t1: c.n[1 - iSol].t + haSure(c) };
}
// Bir anın ekrandaki x'i. Mum, dizi indeksinin yarım altından yarım üstüne kadar yer kaplar (ortası indeksin
// kendisi); zamandanDizi mumun açılışını indeksin kendisine koyar. Yarım indeks sola kaydırınca mumun açılışı sol
// kenarına, kapanışı sağ kenarına düşer: aralık seçilen mumları tam kaplar.
const haDizi = (t) => zamandanDizi(t) - 0.5;
// Kesirli indeksi diziX çevirir (iki komşu mumun ortası arasında doğrusal; js/grafik.js).
const haX = (t) => diziX(haDizi(t));

// ─── Profil (önbellekli) ─────────────────────────────────────────────────────
// Yalnızca bir şey değiştiyse hesaplanır: aralık, satır sayısı, değer alanı, parite, zaman dilimi, veri sürümü
// (ince dilim geldi) ya da replay saati (yeni mum açıldı). Fare gezdirirken, kaydırırken hesap yapılmaz.
const haBellek = new Map();      // çizim id → { anahtar, t0, t1, profil, zd, bekliyor }
let haHesapSayisi = 0;           // test ve hız ölçümü için

function haHesapla(c, stil = cizimStili(c)) {
  const { t0, t1 } = haAralik(c), a = haAyar(stil);
  const anahtar = [durum.parite, durum.zd, t0, t1, a.satir, a.degerAlani, hpVeri.surum, durum.replay ? replaySaati() : "canli"].join("|");
  let o = haBellek.get(c.id);
  if (o && o.anahtar === anahtar) return o;
  // hpVeri.profil aralığın sonunu replay saatinde keser ve yalnızca kapanmış mumları alır (geleceği gizleme).
  const s = hpVeri.profil(t0, t1, { satir: a.satir, degerAlani: a.degerAlani / 100 });
  haHesapSayisi++;
  o = { anahtar, t0, t1, profil: s.profil, zd: s.zd, bekliyor: s.bekliyor };
  haBellek.set(c.id, o);
  return o;
}
// Çizimin son profili (testler ve ayar penceresindeki bilgi satırı): { t0, t1, profil, zd, bekliyor }.
// t0, t1 çizimin aralığıdır (kesilmemiş); profil replay saatine kadar kapanmış mumlardan.
const haSonuc = (c) => haHesapla(c);

// Çizimin ekrandaki kutusu: { sol, sag, ust, alt, iSol, profil }. Profil boşsa (aralıkta kapanmış mum yok: aralık
// replay saatinden sonra) kutu iki noktanın fiyatları arasındadır (en az 24 piksel).
function haKutu(c, stil) {
  const a = haAralik(c), xs = haX(a.t0), xe = haX(a.t1);
  if (xs == null || xe == null) return null;
  const sol = Math.round(Math.min(xs, xe)), sag = Math.max(sol + 2, Math.round(Math.max(xs, xe)));
  const p = haHesapla(c, stil).profil, dolu = p.satirSayisi > 0;
  let y1 = yHesapla(dolu ? p.ust : c.n[0].p), y2 = yHesapla(dolu ? p.alt : c.n[1].p);
  if (y1 == null || y2 == null) return null;
  if (Math.abs(y1 - y2) < 24) { const orta = (y1 + y2) / 2; y1 = orta - 12; y2 = orta + 12; }
  return { sol, sag, ust: Math.round(Math.min(y1, y2)), alt: Math.round(Math.max(y1, y2)), iSol: a.iSol, profil: dolu ? p : null };
}

if (typeof hpVeri !== "object" || typeof hpSatirlariCiz !== "function") {
  // Ortak parçalar js/gosterge/hacim-profili.js'te; o dosya yüklenemediyse araç kaydolmaz (sayfa çalışır).
  console.warn(`[${HA_TUR}] js/gosterge/hacim-profili.js yüklenmemiş; sabit aralık hacim profili aracı yok.`);
} else {
  cizim.turEkle(HA_TUR, {
    ad: "Hacim profili",
    aracAdi: "Hacim profili (sabit aralık)",
    ikon: '<path d="M3.5 3v14M16.5 3v14" stroke="currentColor" stroke-width="1.1" stroke-dasharray="2 2"/><path d="M4 5.5h5M4 8.5h10M4 11.5h7.5M4 14.5h3.5" stroke="currentColor" stroke-width="2"/>',
    tus: "H",
    kategori: "olcum", bolum: "Hacim", sira: 60,
    ipucuEk: "İki mum seç: aradaki hacmin dağılımı · Çift tık: ayarlar",
    nokta: 2,
    varsayilanStil: HA_VARSAYILAN,
    stilAlanlari: [
      { alan: "renk", tip: "dolgu", ad: "Çubuk", saydamlik: "dolguSaydamlik" },
      { alan: "poc", tip: "renk", ad: "POC" },
      { alan: "uzat", tip: "anahtar", ad: "Çizgileri sağa uzat", ikon: HA_IKON_UZAT },
    ],
    // İki uçta birer tutamak: yalnızca zamanı taşır. Aralığın ilk ve son mumunun ortasında (bu zaman dilimindeki
    // mum: tutamağın yeri tam indeks olmalı), dikeyde kutunun ortasında durur.
    tutamaklar(c) {
      const k = haAralik(c), p = haHesapla(c).profil;
      const fiyat = p.satirSayisi ? (p.alt + p.ust) / 2 : (c.n[0].p + c.n[1].p) / 2;
      const ilk = Math.floor(zamandanDizi(k.t0) + 1e-9), son = Math.max(ilk, Math.ceil(zamandanDizi(k.t1) - 1e-9) - 1);
      return [
        { ti: k.iSol, pi: null, t: dizidenZamana(ilk), p: fiyat },
        { ti: 1 - k.iSol, pi: null, t: dizidenZamana(son), p: fiyat },
      ];
    },
    ciz(ctx, c, boyut, secili, stil) {
      const k = haKutu(c, stil);
      if (!k || k.sol > boyut.width || (k.sag < 0 && !stil.uzat)) return;
      const a = haAyar(stil), uzerinde = !secili && cizim.uzerinde === c.id, vurgulu = secili || uzerinde;
      const renk = haRenk(stil.renk, HA_VARSAYILAN.renk);
      // Aralığın zemini ve (seçili ya da üstündeyken) iki kenarı.
      ctx.fillStyle = cizimRgba(renk, vurgulu ? 0.09 : 0.05);
      ctx.fillRect(k.sol, k.ust, k.sag - k.sol, k.alt - k.ust);
      if (vurgulu || !k.profil) {
        ctx.strokeStyle = cizimRgba(renk, 0.6); ctx.lineWidth = 1; ctx.setLineDash(k.profil ? [] : [4, 3]);
        ctx.beginPath();
        for (const x of [k.sol, k.sag]) { ctx.moveTo(cizimKeskinX(x), k.ust); ctx.lineTo(cizimKeskinX(x), k.alt); }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.font = HA_YAZI;
      const p = k.profil;
      if (!p) {
        // Aralıkta kapanmış mum yok (replay saatinden sonrası): yalnızca yer tutan kutu.
        ctx.fillStyle = cizimRgba(renk, 0.9); ctx.textAlign = "left"; ctx.textBaseline = "top";
        if (k.sag - k.sol > 60) ctx.fillText("mum yok", k.sol + 5, k.ust + 4);
        return;
      }
      const ton = (hex, o) => ({ deger: cizimRgba(hex, o), dis: cizimRgba(hex, o * HA_DIS_ORANI) });
      hpSatirlariCiz(ctx, p, {
        x: k.sol, yon: 1, genislik: ((k.sag - k.sol) * a.genislik) / 100, yukseklik: boyut.height,
        renk: ton(renk, a.opaklik), satisRenk: stil.ayrim ? ton(haRenk(stil.satis, HA_VARSAYILAN.satis), a.opaklik) : null,
      });
      // POC (düz) ve VAH / VAL (kesikli): aralık boyunca ya da sağ kenara kadar.
      const son = stil.uzat ? Math.round(boyut.width) : k.sag;
      const pocRenk = haRenk(stil.poc, HA_VARSAYILAN.poc), degerRenk = haRenk(stil.deger, HA_VARSAYILAN.deger);
      const cizgiler = [["POC", p.poc, pocRenk, false], ["VAH", p.vah, degerRenk, true], ["VAL", p.val, degerRenk, true]];
      const yazilan = [];
      for (const [ad, fiyat, cizgiRenk, kesik] of cizgiler) {
        const yy = yHesapla(fiyat);
        if (yy == null) continue;
        const kal = kesik ? 1 : secili ? 2 : 1.5, y = cizimKeskinY(yy, kal);
        ctx.strokeStyle = cizgiRenk; ctx.lineWidth = kal; ctx.setLineDash(kesik ? [6, 4] : []);
        ctx.beginPath(); ctx.moveTo(k.sol, y); ctx.lineTo(son, y); ctx.stroke();
        // Etiket çizginin ucunda: sığıyorsa ucun dışında (çizgiyle aynı hizada), sığmıyorsa ya da çizgi sağ kenara
        // uzatılmışsa ucun içinde, çizginin üstünde. Üst üste gelecek etiket yazılmaz (öncelik POC'ta).
        if (stil.etiket === false || yazilan.some((v) => Math.abs(v - y) < 13)) continue;
        const yazi = `${ad} ${fiyatYaz(fiyat)}`, w = ctx.measureText(yazi).width;
        const disarida = !stil.uzat && son + 5 + w <= boyut.width;
        ctx.fillStyle = cizgiRenk;
        ctx.textAlign = disarida ? "left" : "right";
        ctx.textBaseline = disarida ? "middle" : "bottom";
        // Etiket çoğu zaman mumların üstüne düşer: zemin renginde ince bir hale ile okunur kalır.
        const yx = disarida ? son + 5 : son - 4, yy2 = disarida ? y : y - kal / 2 - 2;
        ctx.setLineDash([]); ctx.lineJoin = "round"; ctx.lineWidth = 3; ctx.strokeStyle = cizimRgba(renkler().zemin, 0.85);
        ctx.strokeText(yazi, yx, yy2);
        ctx.fillText(yazi, yx, yy2);
        yazilan.push(y);
      }
      ctx.setLineDash([]);
    },
    // İki kenar o ucu (zamanı) taşır, içi bütün aralığı. Dar aralıkta kenar payı küçülür ki gövde de tutulabilsin.
    isabet(c, x, y) {
      const k = haKutu(c);
      if (!k || y < k.ust - YAKINLIK || y > k.alt + YAKINLIK || x < k.sol - YAKINLIK || x > k.sag + YAKINLIK) return null;
      const ic = Math.min(YAKINLIK, (k.sag - k.sol) / 4);
      if (x <= k.sol + ic) return { ti: k.iSol, pi: null };
      if (x >= k.sag - ic) return { ti: 1 - k.iSol, pi: null };
      return "govde";
    },
    // Uç taşınırken: sağdaki uç artık bu zaman diliminin bir mumudur (sure = bu dilimin mum süresi). Soldaki uç
    // taşınıyorsa sağdaki mumun süresi olduğu gibi kalır.
    surukleSonrasi(c) {
      const s = cizim.surukle;
      if (!s || s.c !== c || s.tutamak === "govde" || s.tutamak?.ti == null) return;
      if (s.haSure === undefined) s.haSure = haSure(c);
      const ti = s.tutamak.ti, fark = c.n[ti].t - c.n[1 - ti].t;
      const sagda = fark > 0 || (fark === 0 && s.kopya[ti].t >= s.kopya[1 - ti].t);
      c.sure = sagda ? ZD[durum.zd] : s.haSure;
    },
    // Fiyat eksenindeki etiketler yalnızca çizim seçiliyken (eksen kalabalıklaşmasın).
    eksen(c) {
      if (cizim.secili !== c.id) return null;
      const p = haHesapla(c).profil, stil = cizimStili(c);
      if (!p.satirSayisi) return null;
      const deger = haRenk(stil.deger, HA_VARSAYILAN.deger);
      return [{ p: p.vah, renk: deger }, { p: p.val, renk: deger }, { p: p.poc, renk: haRenk(stil.poc, HA_VARSAYILAN.poc) }];
    },
    // olcek yok: profil otomatik fiyat ölçeğine katılmaz.
    silinince: (c) => haBellek.delete(c.id),
    ayarlar: (c) => haAyarAc(c),
  });

  // İnce dilimin verisi gelince çizimler yeniden çizilir (anahtar değişti: yeniden hesaplanır).
  hpVeri.yuklenince(() => { if (durum.mumlar) cizimKatmani.guncelle(); }, HA_TUR);
}

// Yeni biten çizime sağdaki mumun süresi yazılır (çizildiği zaman diliminin mum süresi): aralık bundan sonra
// zaman diliminden bağımsızdır. Çizilirken (cizim.yapim) henüz listede değildir, o sırada dilimin süresi kullanılır.
olay.dinle("cizim", () => {
  if (!durum.mumlar) return;
  let degisti = false;
  for (const c of cizimler()) {
    if (c.tur !== HA_TUR || (Number.isFinite(c.sure) && c.sure > 0)) continue;
    c.sure = ZD[durum.zd];
    degisti = true;
  }
  if (degisti) cizimKaydet();
}, HA_TUR);

// ─── Ayar penceresi ──────────────────────────────────────────────────────────
// Çizime çift tık ve çubuktaki dişli: o çizimin ayarı (c.stil). Araç düğmesine çift tık: seçili bir hacim profili
// varsa onun, yoksa yeni çizimlerin başlayacağı varsayılan (ayar.stil["hacim-araligi"]). Her değişiklik anında
// uygulanır ve kaydedilir; "Tamam" yalnızca kapatır. Renkler ve "sağa uzat" seçili çizim çubuğunda da var.
let haAcikPencere = null;

function haAyarAc(istenen) {
  if (typeof pencere !== "object" || typeof onayKutusu !== "function") { bildir("Ayar penceresi açılamadı: bileşenler yüklenmemiş.", "warning"); return; }
  const secili = seciliCizim();
  const c = istenen?.tur === HA_TUR ? istenen : secili?.tur === HA_TUR ? secili : null;
  const oku = () => (c ? cizimStili(c) : { ...turVarsayilanStili(HA_TUR), ...stilNesnesi(stilNesnesi(ayar.stil)?.[HA_TUR]) });
  const yaz = (d) => { if (c) stilYaz(c, d); else varsayilanStilYaz(HA_TUR, { ...oku(), ...d }); bilgiYaz(); };
  const stil = oku(), a = haAyar(stil);
  const isaretle = (el, ad) => { el.dataset.ha = ad; return el; };
  const satir = (...ogeler) => blOge("div", "bl-satir", null, ogeler);
  const etiket = (yazi) => blOge("span", "bl-etiket", { yazi });
  const onay = (alan, yazi, sonra) => isaretle(onayKutusu({ deger: stil[alan] !== false && !!stil[alan], yazi,
    degisince: (v) => { yaz({ [alan]: v }); if (sonra) sonra(v); } }), alan);

  const genislikYazi = blOge("span", "hp-yuzde-yazi", { yazi: `%${a.genislik}` });
  const satisDugme = isaretle(renkDugmesi({ renk: haRenk(stil.satis, HA_VARSAYILAN.satis), baslik: "Satış (düşüş mumu) rengi", degisince: (r) => yaz({ satis: r }) }), "satis");
  satisDugme.classList.toggle("hp-soluk", !stil.ayrim);
  const bilgi = blOge("div", "bl-not hp-pencere-bilgi");
  function bilgiYaz() {
    if (!c) { bilgi.textContent = "Yeni hacim profili çizimleri bu ayarla başlar; kendi ayarı olmayan çizimler de bunu izler."; return; }
    const s = haSonuc(c), p = s.profil;
    bilgi.textContent = !p.satirSayisi ? "Aralıkta kapanmış mum yok."
      : `${p.mumSayisi} mum (${s.zd})` + (durum.replay && s.t1 > replaySaati() ? " · aralık replay saatinde kesildi, mum açıldıkça büyür" : "") + (s.bekliyor ? " · ince veri yükleniyor…" : "");
  }
  bilgiYaz();

  const icerik = blOge("div", "hp-pencere", null, [
    satir(etiket("Satır sayısı"), isaretle(secimListesi({ deger: a.satir, baslik: "Fiyat aralığının bölündüğü satır sayısı",
      secenekler: HA_SATIRLAR.map((n) => ({ deger: n, yazi: String(n) })), degisince: (v) => yaz({ satir: v }) }), "satir")),
    satir(etiket("Değer alanı (%)"), isaretle(sayiKutusu({ deger: a.degerAlani, adim: 5, min: HA_SINIR.degerAlani[0], max: HA_SINIR.degerAlani[1], genislik: 84,
      baslik: "POC'un çevresinde toplam hacmin bu kadarını taşıyan alan", degisince: (v) => yaz({ degerAlani: v }) }), "degerAlani")),
    satir(etiket("Çubuk genişliği"), isaretle(kaydirici({ deger: a.genislik, min: HA_SINIR.genislik[0], max: HA_SINIR.genislik[1], adim: 5,
      baslik: "En uzun çubuğun (POC) aralığın genişliğine oranı", degisince: (v) => { yaz({ genislik: v }); genislikYazi.textContent = `%${v}`; } }), "genislik"), genislikYazi),
    blOge("div", "bl-ayrac"),
    satir(onay("ayrim", "Alış / satış ayrımı", (v) => satisDugme.classList.toggle("hp-soluk", !v)), blOge("span", "bl-esnek"), satisDugme),
    satir(etiket("VAH / VAL çizgisi"), isaretle(renkDugmesi({ renk: haRenk(stil.deger, HA_VARSAYILAN.deger), baslik: "VAH / VAL çizgisinin rengi", degisince: (r) => yaz({ deger: r }) }), "deger")),
    satir(onay("uzat", "Çizgileri sağa uzat")),
    satir(onay("etiket", "Fiyat etiketleri (POC, VAH, VAL)")),
    bilgi,
  ]);
  const p = pencere.ac({
    baslik: c ? "Hacim profili" : "Hacim profili · varsayılan ayar",
    genislik: 340,
    icerik,
    altSag: isaretle(yaziDugme({ yazi: "Tamam", birincil: true, tikla: () => p.kapat() }), "tamam"),
    kapaninca() { if (haAcikPencere === p) haAcikPencere = null; },
  });
  p.el.classList.add("ha-pencere");
  p.el.dataset.haHedef = c ? "cizim" : "varsayilan";
  haAcikPencere = p;
  return p;
}

// Veri baştan kurulunca (parite, zaman dilimi) önbellek bırakılır; açık pencerenin çizimi ekranda olmayabilir.
olay.dinle("kurulum", () => {
  haBellek.clear();
  if (haAcikPencere) haAcikPencere.kapat();
}, HA_TUR);

modulHazir("hacim-araligi");
