"use strict";

// Market Profile (TPO) göstergesi. js/gosterge/hacim-profili.js'ten sonra yüklenir: ince veriyi onun ortak
// yükleyicisiyle (hpVeri.iste / hpVeri.yuklenince) ister. Hesap js/hesap/market-profili.js'te (saf).
//
// Ne gösterir: ekranda görünen her oturumun (UTC gün ya da hafta) TPO profilini, oturumun kendi zaman aralığının
// içinde, oturum başından sağa doğru. Her periyot (30 dk / 1 sa / 4 sa) bir harftir; fiyatın o periyotta değdiği
// her satıra bir kutu (ya da harf) koyar. POC düz, VAH / VAL kesikli çizgiyle oturum boyunca; sol kenarda ilk
// saatin aralığı (IB) dikey çubuk, açılış solda kısa çentik, son kapanış sağda kısa çentik. Ekranın en sağındaki
// oturumun POC / VAH / VAL'i fiyat ekseninde etiketli. Mumların ARKASINA çizilir, otomatik ölçeğe katılmaz.
//
// Geleceği gizleme: replay açıkken yalnız KAPANIŞI replay saatinden sonra olmayan mumlar hesaba girer (kesim);
// satır adımı önceki oturumun aralığından seçilir. Kural mpOturumProfili'nde, kesim yalnız burada verilir.
//
// Ortak kapsama bıraktığı adlar mp / MP_ ile başlar.

const MP_KIMLIK = "market-profili";
const MP_EN_COK_OTURUM = 40;   // ekranda bundan çok oturum varsa hesaplanmaz (yakınlaştır)
const MP_EN_DAR = 12;          // oturum bu pikselden darsa çizilmez

// ─── Ayar ────────────────────────────────────────────────────────────────────
// ayar.marketProfili = { oturum, periyot (sn), satir (hedef satır), degerAlani (%), gorunum, ib }.
const MP_OTURUMLAR = [["gun", "Gün"], ["hafta", "Hafta"]];
const MP_PERIYOTLAR = [[1800, "30m"], [3600, "1h"], [14400, "4h"]];
const MP_SATIRLAR = [20, 30, 50];
const MP_GORUNUMLER = [["blok", "Blok"], ["harf", "Harf"]];
const MP_VARSAYILAN = { oturum: "gun", periyot: 1800, satir: 30, degerAlani: 70, gorunum: "blok", ib: true };
const MP_SINIR = { degerAlani: [10, 100] };

function mpAyar() {
  const a = ayar.marketProfili && typeof ayar.marketProfili === "object" ? ayar.marketProfili : {};
  const icinde = (liste, v, d) => (liste.some((x) => (Array.isArray(x) ? x[0] : x) === v) ? v : d);
  const va = Number.isFinite(a.degerAlani) && a.degerAlani >= MP_SINIR.degerAlani[0] && a.degerAlani <= MP_SINIR.degerAlani[1] ? a.degerAlani : MP_VARSAYILAN.degerAlani;
  return {
    oturum: icinde(MP_OTURUMLAR, a.oturum, MP_VARSAYILAN.oturum),
    periyot: icinde(MP_PERIYOTLAR, a.periyot, MP_VARSAYILAN.periyot),
    satir: icinde(MP_SATIRLAR, a.satir, MP_VARSAYILAN.satir),
    degerAlani: va,
    gorunum: icinde(MP_GORUNUMLER, a.gorunum, MP_VARSAYILAN.gorunum),
    ib: typeof a.ib === "boolean" ? a.ib : MP_VARSAYILAN.ib,
  };
}
function mpAyarYaz(degisiklik) {
  ayar.marketProfili = { ...mpAyar(), ...degisiklik };
  ayarKaydet();
  mpGosterge.anahtar = "";
  mpKatmani.guncelle();
  mpBilgiYaz();
}

// Renkler Masa değişkenlerinden: profil --m-gosterge-1 (değer alanı belirgin, dışı soluk), POC --m-uyari,
// IB --m-gosterge-2. Kırmızı/yeşil yalnız kâr/zarar için.
const MP_RENK = {
  get ic() { return masaRgba(masaRengi("gosterge-1"), 0.5); },
  get dis() { return masaRgba(masaRengi("gosterge-1"), 0.2); },
  get harfIc() { return masaRengi("gosterge-1"); },
  get harfDis() { return masaRgba(masaRengi("gosterge-1"), 0.55); },
  get poc() { return masaRengi("uyari"); },
  get deger() { return masaRengi("gosterge-1"); },
  get ib() { return masaRengi("gosterge-2"); },
  get ayrac() { return masaRgba(renkler().yazi, 0.25); },
  get centik() { return renkler().anaYazi; },
};

// ─── Kaynak veri ─────────────────────────────────────────────────────────────
// Periyodun yüksek/düşüğü için periyottan uzun olmayan mumlar gerekir. Hedef dilim: süresi periyodu geçmeyen en
// KABA dilim (30m → 15m, 1h → 1h, 4h → 4h; aynı sonucu en az mumla verir). Grafiğin dilimi ondan kısa ya da eşitse
// grafiğin kendi mumları kullanılır. Değilse ince dilim hpVeri ile istenir; gelene kadar (ya da hiç gelmezse)
// grafiğin kendi mumlarıyla hesaplanır (periyot o zaman mum süresi olur). İnce verinin bir oturumu kapsamadığı
// yerde (15m dosyası daha kısa, canlı modda son mumlar) o oturum grafiğin mumlarıyla hesaplanır.
function mpKaynak(periyot) {
  const hedef = [...HACIM_DILIMLER].reverse().find(([, s]) => s <= periyot) || HACIM_DILIMLER[0];
  if (ZD[durum.zd] <= hedef[1]) return { mumlar: null, zd: durum.zd, sure: ZD[durum.zd], bekliyor: false };
  const alt = window.VERI?.[`${durum.parite}_${hedef[0]}`];
  if (alt?.length) return { mumlar: alt, zd: hedef[0], sure: hedef[1], bekliyor: false };
  return { mumlar: null, zd: durum.zd, sure: ZD[durum.zd], bekliyor: hpVeri.iste(hedef[0]) };
}

// ─── Görünen oturumların profili ─────────────────────────────────────────────
// Hesap yalnız çizim sırasında ve yalnız bir şey değiştiyse yapılır (anahtar: parite, dilim, görünen ilk ve son
// oturum, ayar, açılmış son mum, veri sürümü). Canlı modda son mum yerinde değişince sonMum() anahtarı bırakır.
const mpGosterge = {
  anahtar: "",
  oturumlar: [],         // [{ profil, zd }]: görünen oturumlar, zaman sırasıyla (yalnız periyodu olanlar)
  cok: 0,                // ekranda MP_EN_COK_OTURUM'dan çok oturum varsa sayısı (hesaplanmadı)
  zd: null,              // ince kaynak dilimi (grafiğinki de olabilir)
  bekliyor: false,
  hesapSayisi: 0,
  bozuk: false,
};

function mpBosalt() {
  Object.assign(mpGosterge, { anahtar: "", oturumlar: [], cok: 0, zd: null, bekliyor: false });
}

function mpGuncelle() {
  if (!durum.mumlar || mpGosterge.bozuk || !gosterge.acik(MP_KIMLIK)) { if (mpGosterge.anahtar) mpBosalt(); return mpGosterge.oturumlar; }
  const r = gorunenDizi();
  if (!r || !isFinite(r.from) || !isFinite(r.to)) return mpGosterge.oturumlar;
  const m = durum.mumlar, a = mpAyar();
  const bas = Math.max(0, Math.ceil(r.from)), bit = Math.min(durum.i, Math.floor(r.to));
  const kesim = durum.replay ? replaySaati() : Infinity;
  const anahtar = [durum.parite, durum.zd, bas, bit, durum.i, m.length, JSON.stringify(a), hpVeri.surum, kesim].join("|");
  if (anahtar === mpGosterge.anahtar) return mpGosterge.oturumlar;
  mpBosalt();
  mpGosterge.anahtar = anahtar;
  if (bas > bit) { mpBilgiYaz(); return mpGosterge.oturumlar; }

  const sure = mpOturumSuresi(a.oturum);
  const ilk = mpOturumBasi(m[bas][0], a.oturum), son = mpOturumBasi(m[bit][0], a.oturum);
  const sayi = Math.round((son - ilk) / sure) + 1;
  if (sayi > MP_EN_COK_OTURUM) { mpGosterge.cok = sayi; mpBilgiYaz(); return mpGosterge.oturumlar; }

  const k = mpKaynak(a.periyot);
  const grafikSonu = Math.min(kesim, m[m.length - 1][0] + ZD[durum.zd]);
  const secenek = { oturum: a.oturum, periyot: a.periyot, satirHedefi: a.satir, degerAlani: a.degerAlani / 100, kesim };
  for (let t0 = ilk; t0 <= son; t0 += sure) {
    let kaynak = { mumlar: m, sure: ZD[durum.zd], zd: durum.zd };
    if (k.mumlar) {
      // İnce veri oturumu kapsıyor mu? (Sonda bir grafik mumundan az eksik olabilir: son mum henüz kapanmamıştır.)
      const x = k.mumlar, gerek = Math.min(t0 + sure, grafikSonu);
      const basKapsar = x[0][0] <= Math.max(t0, m[0][0]);
      const sonKapsar = x[x.length - 1][0] + k.sure > gerek - ZD[durum.zd];
      if (basKapsar && sonKapsar) kaynak = k;
    }
    const profil = mpOturumProfili(kaynak.mumlar, kaynak.sure, t0, secenek);
    if (profil.periyotSayisi) mpGosterge.oturumlar.push({ profil, zd: kaynak.zd });
  }
  mpGosterge.zd = k.zd;
  mpGosterge.bekliyor = k.bekliyor;
  mpGosterge.hesapSayisi++;
  mpBilgiYaz();
  return mpGosterge.oturumlar;
}

// ─── Grafik katmanı ──────────────────────────────────────────────────────────
// Zaman → x: zamanı içeren mumun sol kenarından orantılı (mum boşlukları yok sayılır). Verinin sonundan sonraki
// zaman (sürmekte olan oturumun sonu) son mumdan ileri doğru uzatılır.
function mpZamanX(t) {
  const m = durum.mumlar, s = ZD[durum.zd];
  let j = mpIlkMum(m, t);
  if (j >= m.length || m[j][0] > t) j = Math.max(0, j - 1);
  return diziX(j - 0.5 + (t - m[j][0]) / s);
}

// ─── TPO satırlarını çizme (ortak) ───────────────────────────────────────────
// Profilin satırlarını x0'dan sağa, periyot başına cw piksellik kutu (ya da harf) olarak çizer. Sabit aralık aracı
// (js/cizim/araclar/tpo-araligi.js) da bunu kullanır. o:
//   x0, cw        ilk kutunun sol kenarı ve bir TPO'nun genişliği
//   harfli        harf görünümü (yer yetmezse kutuya düşer)
//   yukseklik     çizim alanının yüksekliği (dışarıda kalan satır çizilmez)
//   renk          { ic, dis, poc, harfIc, harfDis, harfPoc }: değer alanı içi / dışı / POC satırı
function mpSatirlariCiz(ctx, p, o) {
  const { x0, cw, harfli, renk } = o;
  const y = (f) => mumSerisi.priceToCoordinate(f);
  let yAlt = y(p.taban);
  for (let i = 0; i < p.satirSayisi; i++) {
    const yUst = y(p.taban + (i + 1) * p.adim), ya = yAlt;
    yAlt = yUst;
    if (ya == null || yUst == null || yUst > o.yukseklik || ya < 0) continue;
    const ust = Math.round(yUst), h = Math.max(1, Math.round(ya) - ust);
    const icte = i >= p.vaAltSatir && i <= p.vaUstSatir, poc = i === p.pocSatir;
    const liste = p.satirlar[i];
    if (harfli && cw >= 7 && h >= 8) {
      const boy = Math.min(h - 1, 12, Math.floor(cw + 2));
      ctx.font = `600 ${boy}px ${YAZI_TIPI}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = poc ? renk.harfPoc : icte ? renk.harfIc : renk.harfDis;
      for (let k = 0; k < liste.length; k++) ctx.fillText(mpHarf(liste[k]), x0 + (k + 0.5) * cw, ust + h / 2);
      continue;
    }
    ctx.fillStyle = poc ? renk.poc : icte ? renk.ic : renk.dis;
    const hh = h >= 4 ? h - 1 : h;
    if (cw >= 4) for (let k = 0; k < liste.length; k++) ctx.fillRect(Math.round(x0 + k * cw), ust, Math.max(1, Math.round(cw) - 1), hh);
    else ctx.fillRect(Math.round(x0), ust, Math.max(1, liste.length * cw), hh);
  }
}

function mpOturumCiz(ctx, boyut, p, a) {
  const x0 = mpZamanX(p.t0), x1 = mpZamanX(p.t1);
  if (x0 == null || x1 == null || x1 < 0 || x0 > boyut.width) return false;
  const W = x1 - x0;
  if (W < MP_EN_DAR) return false;
  const y = (f) => mumSerisi.priceToCoordinate(f);
  const en = p.tpo[p.pocSatir] || 1;
  const harfli = a.gorunum === "harf";
  const cw = Math.min(harfli ? 11 : 8, (W * 0.9) / en);

  // Oturum ayracı.
  ctx.strokeStyle = MP_RENK.ayrac;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3]);
  ctx.beginPath(); ctx.moveTo(Math.round(x0) + 0.5, 0); ctx.lineTo(Math.round(x0) + 0.5, boyut.height); ctx.stroke();
  ctx.setLineDash([]);

  mpSatirlariCiz(ctx, p, { x0, cw, harfli, yukseklik: boyut.height,
    renk: { ic: MP_RENK.ic, dis: MP_RENK.dis, poc: masaRgba(MP_RENK.poc, 0.6), harfIc: MP_RENK.harfIc, harfDis: MP_RENK.harfDis, harfPoc: MP_RENK.poc } });

  // POC, VAH, VAL: oturum boyunca.
  const cizgi = (fiyat, renk, kesik) => {
    const yy = y(fiyat);
    if (yy == null) return;
    ctx.strokeStyle = renk;
    ctx.lineWidth = 1;
    ctx.setLineDash(kesik ? [5, 4] : []);
    ctx.beginPath(); ctx.moveTo(x0, Math.round(yy) + 0.5); ctx.lineTo(x1, Math.round(yy) + 0.5); ctx.stroke();
  };
  cizgi(p.vah, MP_RENK.deger, true);
  cizgi(p.val, MP_RENK.deger, true);
  cizgi(p.poc, MP_RENK.poc, false);
  ctx.setLineDash([]);

  // IB: sol kenarda dikey çubuk.
  if (a.ib && p.ibYuksek != null) {
    const yu = y(p.ibYuksek), ya = y(p.ibDusuk);
    if (yu != null && ya != null) {
      ctx.fillStyle = MP_RENK.ib;
      ctx.fillRect(Math.round(x0) - 3, Math.round(yu), 2, Math.max(1, Math.round(ya - yu)));
    }
  }
  // Açılış (solda) ve son kapanış (sağda) çentikleri.
  ctx.strokeStyle = MP_RENK.centik;
  ctx.lineWidth = 2;
  const centik = (fiyat, xa, xb) => {
    const yy = y(fiyat);
    if (yy == null) return;
    ctx.beginPath(); ctx.moveTo(xa, Math.round(yy)); ctx.lineTo(xb, Math.round(yy)); ctx.stroke();
  };
  centik(p.acilis, x0 - 8, x0 - 3);
  const sag = x0 + en * cw;
  centik(p.kapanis, sag + 2, sag + 7);
  return true;
}

const mpCizim = { cizilen: 0, dar: 0 }; // son karede çizilen ve dar diye atlanan oturum (test ve bilgi satırı)

function mpCiz(ctx, boyut) {
  const liste = mpGuncelle();
  mpCizim.cizilen = 0; mpCizim.dar = 0;
  if (!liste.length) return;
  const a = mpAyar();
  for (const o of liste) {
    const x0 = mpZamanX(o.profil.t0), x1 = mpZamanX(o.profil.t1);
    if (x0 != null && x1 != null && x1 - x0 < MP_EN_DAR) { mpCizim.dar++; continue; }
    if (mpOturumCiz(ctx, boyut, o.profil, a)) mpCizim.cizilen++;
  }
}

// Ekranın en sağındaki oturumun POC / VAH / VAL etiketi.
const mpSonProfil = () => mpGosterge.oturumlar[mpGosterge.oturumlar.length - 1]?.profil ?? null;
const mpEtiket = (alan, ad, renk) => ({
  coordinate: () => mumSerisi.priceToCoordinate(mpSonProfil()?.[alan] ?? NaN) ?? -100,
  text: () => `${ad} ${mumSerisi.priceFormatter().format(mpSonProfil()?.[alan] ?? 0)}`,
  textColor: () => zemineYazi(renk()),
  backColor: () => renk(),
  visible: () => !!mpSonProfil(),
  tickVisible: () => true,
});
const MP_ETIKETLER = [mpEtiket("vah", "TPO VAH", () => MP_RENK.deger), mpEtiket("val", "TPO VAL", () => MP_RENK.deger), mpEtiket("poc", "TPO POC", () => MP_RENK.poc)];

const mpKatmani = {
  guncelle: () => {},
  attached({ requestUpdate }) { this.guncelle = requestUpdate; },
  detached() {},
  updateAllViews() {},
  paneViews() {
    return [{
      zOrder: () => "bottom",
      renderer: () => ({
        draw(hedef) {
          hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
            ctx.save();
            // Hata bir kez bildirilir; gösterge yeniden kurulana kadar çizilmez, sayfanın geri kalanı sürer.
            try { mpCiz(ctx, mediaSize); } catch (e) { mpGosterge.bozuk = true; mpBosalt(); hataBildir(MP_KIMLIK, e); }
            ctx.restore();
          });
        },
      }),
    }];
  },
  priceAxisViews() {
    try { return mpGuncelle().length ? MP_ETIKETLER : []; }
    catch (e) { mpGosterge.bozuk = true; mpBosalt(); hataBildir(MP_KIMLIK, e); return []; }
  },
};
mumSerisi.attachPrimitive(mpKatmani);
hpVeri.yuklenince(() => { mpGosterge.anahtar = ""; mpKatmani.guncelle(); }, MP_KIMLIK);

// ─── Menü ────────────────────────────────────────────────────────────────────
function mpBilgiYaz() {
  const el = document.querySelector("#mp-bilgi");
  if (!el) return;
  let metin = "Kapalı";
  if (gosterge.acik(MP_KIMLIK)) {
    const g = mpGosterge, p = mpSonProfil(), f = (x) => fiyatBicimle(x);
    if (g.cok) metin = `Ekranda ${g.cok} oturum var (en çok ${MP_EN_COK_OTURUM}): yakınlaştır ya da haftalık oturum seç`;
    else if (!p) metin = "Ekranda açılmış mum yok";
    else {
      metin = `${g.oturumlar.length} oturum` + (g.zd !== durum.zd ? ` · ${g.zd} mumlarından` : "") + (g.bekliyor ? " · ince veri yükleniyor…" : "")
        + ` · son oturum: POC ${f(p.poc)}, VA ${f(p.val)} – ${f(p.vah)}` + (p.ibYuksek != null ? `, IB ${f(p.ibDusuk)} – ${f(p.ibYuksek)}` : "");
    }
  }
  if (el.textContent !== metin) el.textContent = metin;
}

const mpSecenekler = (ad, liste) => liste.map((x) => {
  const [v, yazi] = Array.isArray(x) ? x : [x, String(x)];
  return `<input class="secenek" type="radio" name="${ad}" value="${v}" aria-label="${yazi}">`;
}).join("");

gosterge.ekle({
  kimlik: MP_KIMLIK, ad: "Market Profile (TPO)", kod: "TPO", tur: "hacim", sira: 35, varsayilanAcik: false,
  ozet: () => {
    const a = mpAyar();
    return `${MP_OTURUMLAR.find(([v]) => v === a.oturum)[1]} · ${MP_PERIYOTLAR.find(([v]) => v === a.periyot)[1]} · VA %${a.degerAlani}`;
  },
  kur() {
    mpGosterge.bozuk = false;
    mpBosalt();
    mpKatmani.guncelle();
    mpBilgiYaz();
  },
  mum() { mpKatmani.guncelle(); },
  sonMum() { mpGosterge.anahtar = ""; mpKatmani.guncelle(); },
  tema() { mpKatmani.guncelle(); },
  menu(kap) {
    kap.innerHTML = `<div class="gosterge-bas">
        ${gosterge.anahtar(MP_KIMLIK, "var(--m-gosterge-1)", "Market Profile")}
        <span class="gosterge-not">TPO, oturum başına</span>
      </div>
      <div class="hp-ayar">
        <span>Oturum</span>
        <div id="mp-oturum" class="secenekler" title="Profilin kapsadığı süre (UTC; hafta pazartesi başlar)">${mpSecenekler("mp-oturum", MP_OTURUMLAR)}</div>
        <span>Periyot</span>
        <div id="mp-periyot" class="secenekler" title="Bir harfin (TPO) süresi">${mpSecenekler("mp-periyot", MP_PERIYOTLAR)}</div>
        <span>Satır</span>
        <div id="mp-satir" class="secenekler" title="Önceki oturumun aralığı yaklaşık bu kadar satıra bölünür">${mpSecenekler("mp-satir", MP_SATIRLAR)}</div>
        <label for="mp-deger" title="POC'un çevresinde TPO'ların bu kadarını taşıyan alan">Değer alanı</label>
        <span class="hp-yuzde">% <input id="mp-deger" type="number" class="girdi kucuk" min="${MP_SINIR.degerAlani[0]}" max="${MP_SINIR.degerAlani[1]}" step="1" inputmode="numeric"></span>
        <span>Görünüm</span>
        <div id="mp-gorunum" class="secenekler" title="Harfler yakınlaşınca görünür; uzakta kutu çizilir">${mpSecenekler("mp-gorunum", MP_GORUNUMLER)}</div>
      </div>
      <label class="onay-kap"><input id="mp-ib" type="checkbox" class="onay-kutu"> İlk saati (IB) göster</label>
      <p id="mp-bilgi" class="gosterge-not"></p>
      <p class="gosterge-not"><span class="hp-cizgi" style="border-color:var(--m-uyari)"></span>POC: fiyatın en çok periyot kaldığı seviye;
        <span class="hp-cizgi hp-kesik" style="border-color:var(--m-gosterge-1)"></span>VAH / VAL: TPO'ların %${MP_VARSAYILAN.degerAlani}'inin alanı;
        <span class="hp-cizgi" style="border-color:var(--m-gosterge-2)"></span>IB: ilk saatin aralığı</p>`;
    const sayiAyar = { "mp-periyot": "periyot", "mp-satir": "satir" };
    for (const ad of ["mp-oturum", "mp-periyot", "mp-satir", "mp-gorunum"]) {
      dinle(kap.querySelector(`#${ad}`), "change", (e) => {
        const alan = sayiAyar[ad] || ad.slice(3);
        mpAyarYaz({ [alan]: sayiAyar[ad] ? Number(e.target.value) : e.target.value });
      }, MP_KIMLIK);
    }
    const el = kap.querySelector("#mp-deger");
    dinle(el, "input", () => {
      const v = Number(el.value), gecerli = el.value.trim() !== "" && Number.isFinite(v) && v >= MP_SINIR.degerAlani[0] && v <= MP_SINIR.degerAlani[1];
      el.classList.toggle("hatali", !gecerli);
      if (gecerli) mpAyarYaz({ degerAlani: v });
    }, MP_KIMLIK);
    dinle(el, "change", () => this.menuYaz(), MP_KIMLIK);
    dinle(kap.querySelector("#mp-ib"), "change", (e) => mpAyarYaz({ ib: e.target.checked }), MP_KIMLIK);
  },
  menuYaz() {
    const a = mpAyar();
    for (const [ad, v] of [["mp-oturum", a.oturum], ["mp-periyot", a.periyot], ["mp-satir", a.satir], ["mp-gorunum", a.gorunum]]) {
      document.querySelectorAll(`[name="${ad}"]`).forEach((r) => (r.checked = r.value === String(v)));
    }
    const d = document.querySelector("#mp-deger");
    if (d) { d.value = a.degerAlani; d.classList.remove("hatali"); }
    const ib = document.querySelector("#mp-ib");
    if (ib) ib.checked = a.ib;
    mpBilgiYaz();
  },
});

modulHazir("market-profili");
