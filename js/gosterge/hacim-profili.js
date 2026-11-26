"use strict";

// Hacim profili göstergesi (görünen aralık). js/gosterge/cekirdek.js'ten sonra yüklenir.
// Hesap js/hesap/hacim-profili.js'te (saf: hacimProfiliZaman, hacimKaynakDilimi); burası hangi mumların
// hesaba gireceğini seçer, profili grafiğe çizer ve Göstergeler menüsündeki bölümünü kurar.
//
// Ne gösterir: ekranda görünen mumlarda hacmin hangi FİYATLARDA döndüğünü. Grafiğin sağında, fiyat ekseninin
// hemen solunda yatay çubuklar (mumların arkasında); en uzun çubuk POC, değer alanının içindeki satırlar
// belirgin, dışındakiler soluk. POC düz, VAH ve VAL kesikli çizgiyle ekran boyunca; fiyat ekseninde etiketleri.
// Kaydırınca, yakınlaştırınca ve replay'de yeni mum açılınca yeniden hesaplanır.
//
// Bu dosyada iki ortak parça da var; sabit aralık aracı (js/cizim/araclar/hacim-araligi.js) bunları kullanır:
//   hpVeri.profil(t0, t1, secenek)   bir zaman aralığının profili: geleceği gizler, kaynak dilimi seçer
//   hpSatirlariCiz(ctx, profil, o)   profilin satırlarını yatay çubuk olarak çizer
// Ortak kapsama bıraktığı adlar hp / HP_ ile başlar (hacim… adları hesap dosyasınındır).

const HP_KIMLIK = "hacim-profili";

// ─── Kaynak veri (ortak) ─────────────────────────────────────────────────────
// Profil, grafiğin kendi mumlarından değil, olabildiğince İNCE bir zaman diliminin mumlarından hesaplanır
// (4h grafikte 15m mumları): elimizde işlem verisi yok, bir mumun hacmi düşük–yüksek aralığına eşit yayılmış
// sayılıyor; mum ne kadar inceyse bu varsayım o kadar az şey söyler. Hangi dilim: hacimKaynakDilimi (mum
// sayısı sınırı aşmayan en ince dilim). O dilimin verisi bellekte yoksa veriYukle ile istenir (eşzamansız);
// gelene kadar bellekteki daha kaba bir dilimle, o da yoksa grafiğin kendi mumlarıyla hesaplanır. Veri gelince
// surum artar (önbellek anahtarlarına girer) ve dinleyenler yeniden çizer. Yüklenemeyen dilim (dosyası yok)
// bir kez bildirilir, yeniden denenmez; bir sonraki kaba dilime geçilir.
//
// Geleceği gizleme: replay açıkken aralığın sonu replay saatinde (açılmış son mumun kapanışı) kesilir ve
// hacimProfiliZaman yalnızca KAPANIŞI o andan sonra olmayan mumları alır. Alt dilimde de aynı kural: 4h'in son
// açık mumu 20:00–24:00 ise 15m'in 23:45 mumu girer, 00:00 mumu girmez. Bu dosyadaki ve araçtaki her profil
// buradan geçer; kural tek yerdedir.
const hpVeri = {
  surum: 0,              // yeni bir dilimin verisi geldikçe (ya da gelemeyeceği anlaşıldıkça) artar
  hesapSayisi: 0,        // yapılan profil hesabı (test ve hız ölçümü için)
  istenen: new Map(),    // "PARITE_zd" → "bekliyor" | "yok"
  dinleyenler: [],       // veri gelince çağrılacaklar (yeniden çizim)

  yuklenince(f, modul) { hpVeri.dinleyenler.push(guvenli(modul, f)); },

  _bitti(anahtar, oldu, zd) {
    if (oldu) hpVeri.istenen.delete(anahtar); else hpVeri.istenen.set(anahtar, "yok");
    hpVeri.surum++;
    if (!oldu) {
      console.warn(`[${HP_KIMLIK}] veri/${anahtar}.js yüklenemedi; hacim profili daha kaba mumlarla hesaplanıyor.`);
      bildir(`Hacim profili: ${zd} verisi yüklenemedi (veri/${anahtar}.js). Daha kaba mumlarla hesaplanıyor.`, "info");
    }
    for (const f of hpVeri.dinleyenler) f();
  },

  // Dilimin verisini ister. Dönen: yolda mı (true) yoksa yüklenemedi mi (false).
  iste(zd) {
    const anahtar = `${durum.parite}_${zd}`, d = hpVeri.istenen.get(anahtar);
    if (d) return d === "bekliyor";
    hpVeri.istenen.set(anahtar, "bekliyor");
    const bitti = (oldu) => guvenli(HP_KIMLIK, () => hpVeri._bitti(anahtar, oldu && !!window.VERI?.[anahtar], zd));
    // Sayfa aynı dosyayı o anda yüklüyorsa (zaman dilimi değiştiriliyor) ikinci bir <script> eklenmez: dosya iki
    // kez çalışırsa window.VERI'deki dizi değişir ve grafiğin tuttuğu diziyle aynı nesne olmaktan çıkar.
    const yolda = [...document.querySelectorAll("script[src]")].find((s) => s.getAttribute("src") === `veri/${anahtar}.js`);
    if (yolda) {
      yolda.addEventListener("load", bitti(true), { once: true });
      yolda.addEventListener("error", bitti(false), { once: true });
    } else {
      veriYukle(durum.parite, zd).then(bitti(true), bitti(false));
    }
    return true;
  },

  // [t0, t1] zaman aralığının (saniye) profili. Dönen: { profil, zd, sure, bekliyor }.
  //   zd, sure   hesapta kullanılan dilim ve mum süresi (profil.bas / profil.bit o dilimin dizisindeki dizinler)
  //   bekliyor   daha ince bir dilimin verisi yolda; gelince sonuç yenilenecek
  profil(t0, t1, secenek) {
    const kendi = durum.zd, m = durum.mumlar;
    // Aralık verinin sonunu geçemez; replay'de açılmış son mumun kapanışını da geçemez (geleceği gizleme).
    t1 = Math.min(t1, m[m.length - 1][0] + ZD[kendi]);
    if (durum.replay) t1 = Math.min(t1, replaySaati());
    const ince = hacimKaynakDilimi(kendi, Math.max(0, t1 - t0));
    const a = HACIM_DILIMLER.findIndex(([z]) => z === ince), b = HACIM_DILIMLER.findIndex(([z]) => z === kendi);
    let bekliyor = false;
    for (let k = a; a >= 0 && k < b; k++) {
      const [zd, sure] = HACIM_DILIMLER[k];
      const alt = window.VERI?.[`${durum.parite}_${zd}`];
      // Bellekte yok: istenir. Zaten bir dilim yoldaysa daha kabası istenmez (gelince yeniden bakılır).
      if (!alt) { if (!bekliyor) bekliyor = hpVeri.iste(zd); continue; }
      // İnce dilimin verisi aralığı kapsamıyorsa (15m yalnızca son yılları tutuyor) kullanılmaz: eksik mumlar
      // profili sessizce küçültürdü. Sonda bir grafik mumundan az eksik olabilir: verinin son mumu henüz
      // kapanmamıştır, ince dilimde onun yalnızca o ana kadarki mumları vardır.
      if (!alt.length || alt[0][0] > t0 || alt[alt.length - 1][0] + sure <= t1 - ZD[kendi]) continue;
      hpVeri.hesapSayisi++;
      return { profil: hacimProfiliZaman(alt, sure, t0, t1, secenek), zd, sure, bekliyor };
    }
    hpVeri.hesapSayisi++;
    return { profil: hacimProfiliZaman(m, ZD[kendi], t0, t1, secenek), zd: kendi, sure: ZD[kendi], bekliyor };
  },
};

// ─── Satırları çizme (ortak) ─────────────────────────────────────────────────
// Profilin satırlarını yatay çubuk olarak çizer. o:
//   x, yon        çubukların başladığı kenar ve yönü: +1 sağa (sabit aralık aracı), −1 sola (gösterge)
//   genislik      en büyük satırın (POC) piksel boyu; öbürleri hacmiyle orantılı
//   yukseklik     çizim alanının yüksekliği (dışarıda kalan satır çizilmez)
//   renk          { deger, dis }: değer alanının içindeki ve dışındaki satırın dolgusu
//   satisRenk     verilirse satır ikiye bölünür: kenara yakın parça alış (renk), devamı satış (satisRenk)
// Satır sınırları tam piksele yuvarlanır (bulanık kenar olmasın); satır 3 pikselden yüksekse aralarında
// 1 piksel boşluk kalır. Fiyat → piksel çevirisi her sınır için ayrı yapılır (ölçek doğrusal olmasa da doğru).
function hpSatirlariCiz(ctx, p, o) {
  const n = p.satirSayisi, en = n ? p.toplam[p.pocSatir] : 0;
  if (!(en > 0)) return;
  const y = (fiyat) => mumSerisi.priceToCoordinate(fiyat);
  // Bütün mumlar tek fiyatta: yüksekliği olmayan tek satır; o fiyatta 3 piksellik bir çubuk.
  if (p.adim === 0) {
    const yy = y(p.alt);
    if (yy == null) return;
    ctx.fillStyle = o.renk.deger;
    ctx.fillRect(o.yon > 0 ? o.x : o.x - o.genislik, Math.round(yy) - 1, o.genislik, 3);
    return;
  }
  let ust = y(p.alt);
  for (let i = 0; i < n; i++) {
    const alt = ust;
    ust = y(i === n - 1 ? p.ust : p.alt + (i + 1) * p.adim);
    if (alt == null || ust == null || ust > o.yukseklik || alt < 0 || !(p.toplam[i] > 0)) continue;
    const ya = Math.round(alt), yu = Math.round(ust);
    const h = ya - yu >= 3 ? ya - yu - 1 : Math.max(1, ya - yu);
    const icte = i >= p.vaAltSatir && i <= p.vaUstSatir;
    const w = (p.toplam[i] / en) * o.genislik;
    const wa = o.satisRenk ? (p.alis[i] / en) * o.genislik : w;
    ctx.fillStyle = icte ? o.renk.deger : o.renk.dis;
    ctx.fillRect(o.yon > 0 ? o.x : o.x - wa, yu, wa, h);
    if (!o.satisRenk) continue;
    ctx.fillStyle = icte ? o.satisRenk.deger : o.satisRenk.dis;
    ctx.fillRect(o.yon > 0 ? o.x + wa : o.x - w, yu, w - wa, h);
  }
}

// ─── Ayar ────────────────────────────────────────────────────────────────────
// ayar.hacimProfili = { satir, degerAlani (%), genislik (grafiğin %'si), ayrim (alış/satış iki tonda) }.
// Açık/kapalı durumu öbür göstergeler gibi ayar.gosterge["hacim-profili"]'te. Depodaki bozuk değer varsayılana döner.
const HP_SATIRLAR = [24, 48, 96, 150];
const HP_VARSAYILAN = { satir: 24, degerAlani: 70, genislik: 30, ayrim: true };
const HP_SINIR = { degerAlani: [10, 100], genislik: [5, 80] };
// Renkler Masa değişkenlerinden (o anki tema): alış --m-gosterge-1, satış --m-gosterge-2 (kırmızı/yeşil yalnızca
// kâr/zarar için), POC --m-uyari, değer alanı çizgileri --m-gosterge-1. Değer alanının içi belirgin, dışı soluk.
const HP_RENK = {
  get alis() { const r = masaRengi("gosterge-1"); return { deger: masaRgba(r, 0.42), dis: masaRgba(r, 0.15) }; },
  get satis() { const r = masaRengi("gosterge-2"); return { deger: masaRgba(r, 0.45), dis: masaRgba(r, 0.16) }; },
  get poc() { return masaRengi("uyari"); },
  get deger() { return masaRengi("gosterge-1"); },
};

function hpAyar() {
  const a = ayar.hacimProfili && typeof ayar.hacimProfili === "object" ? ayar.hacimProfili : {};
  const sayi = (ad) => (Number.isFinite(a[ad]) && a[ad] >= HP_SINIR[ad][0] && a[ad] <= HP_SINIR[ad][1] ? a[ad] : HP_VARSAYILAN[ad]);
  return {
    satir: HP_SATIRLAR.includes(a.satir) ? a.satir : HP_VARSAYILAN.satir,
    degerAlani: sayi("degerAlani"), genislik: sayi("genislik"),
    ayrim: typeof a.ayrim === "boolean" ? a.ayrim : HP_VARSAYILAN.ayrim,
  };
}
function hpAyarYaz(degisiklik) {
  ayar.hacimProfili = { ...hpAyar(), ...degisiklik };
  ayarKaydet();
  hpKatmani.guncelle();
}

// ─── Görünen aralığın profili ────────────────────────────────────────────────
// Ekranda görünen mumlar: ortası ekranda olan mumlar, replay'de yalnızca açılmış olanlar (durum.i'ye kadar).
// Hesap yalnızca çizim sırasında ve yalnızca bir şey değiştiyse yapılır: anahtar (parite, dilim, ilk ve son
// görünen mum, satır sayısı, değer alanı, veri sürümü) aynıysa önceki sonuç kullanılır. Böylece kare başına
// en çok bir hesap olur; kaydırırken yalnızca kenardan bir mum girip çıktığında, fare gezdirirken hiç.
// Son hesap burada durur (testler ve menüdeki bilgi satırı buradan okur).
const hpGosterge = {
  anahtar: "",
  profil: null,          // hacimProfiliZaman'ın döndürdüğü profil; gösterge kapalıysa ya da görünen mum yoksa null
  bas: -1, bit: -1,      // görünen ilk ve son mum (durum.mumlar'daki dizin)
  t0: null, t1: null,    // hesaba giren zaman aralığı: ilk mumun açılışı, son mumun kapanışı
  zd: null,              // hesapta kullanılan dilim
  bekliyor: false,       // daha ince dilimin verisi yolda
  hesapSayisi: 0,        // bu göstergenin yaptığı hesap sayısı
  bozuk: false,          // çizim hata verdi: yeniden kurulana kadar çizilmez
};

function hpGostergeBosalt() {
  Object.assign(hpGosterge, { anahtar: "", profil: null, bas: -1, bit: -1, t0: null, t1: null, zd: null, bekliyor: false });
}

function hpGostergeGuncelle() {
  if (!durum.mumlar || hpGosterge.bozuk || !gosterge.acik(HP_KIMLIK)) { if (hpGosterge.anahtar) hpGostergeBosalt(); return null; }
  const r = gorunenDizi();
  if (!r || !isFinite(r.from) || !isFinite(r.to)) return hpGosterge.profil;
  const bas = Math.max(0, Math.ceil(r.from)), bit = Math.min(durum.i, Math.floor(r.to));
  const a = hpAyar();
  const anahtar = `${durum.parite}|${durum.zd}|${bas}|${bit}|${a.satir}|${a.degerAlani}|${hpVeri.surum}`;
  if (anahtar === hpGosterge.anahtar) return hpGosterge.profil;
  if (bas > bit) { // ekranda açılmış mum yok (grafik sağdaki boşluğa kaydırılmış)
    hpGostergeBosalt();
    hpGosterge.anahtar = anahtar;
    hpBilgiYaz();
    return null;
  }
  const m = durum.mumlar, t0 = m[bas][0], t1 = m[bit][0] + ZD[durum.zd];
  const s = hpVeri.profil(t0, t1, { satir: a.satir, degerAlani: a.degerAlani / 100 });
  Object.assign(hpGosterge, { anahtar, profil: s.profil, bas, bit, t0, t1, zd: s.zd, bekliyor: s.bekliyor });
  hpGosterge.hesapSayisi++;
  hpBilgiYaz();
  return s.profil;
}

// ─── Grafik katmanı ──────────────────────────────────────────────────────────
// Çubuklar ve çizgiler mumların ARKASINA çizilir (zOrder "bottom"): mumu hiçbir zaman örtmez.
// autoscaleInfo yok: profil otomatik fiyat ölçeğine katılmaz, ekranı POC'a doğru çekmez.
const hpFiyatYaz = (p) => mumSerisi.priceFormatter().format(p);
const hpEtiket = (alan, ad, renk) => ({
  coordinate: () => mumSerisi.priceToCoordinate(hpGosterge.profil?.[alan] ?? NaN) ?? -100,
  text: () => `${ad} ${hpFiyatYaz(hpGosterge.profil?.[alan] ?? 0)}`,
  textColor: () => zemineYazi(renk()),
  backColor: () => renk(),
  visible: () => !!hpGosterge.profil?.satirSayisi,
  tickVisible: () => true,
});
const HP_ETIKETLER = [hpEtiket("vah", "VAH", () => HP_RENK.deger), hpEtiket("val", "VAL", () => HP_RENK.deger), hpEtiket("poc", "POC", () => HP_RENK.poc)];

function hpGostergeCiz(ctx, boyut) {
  const p = hpGostergeGuncelle();
  if (!p || !p.satirSayisi) return;
  const a = hpAyar();
  hpSatirlariCiz(ctx, p, {
    x: boyut.width, yon: -1, genislik: (boyut.width * a.genislik) / 100, yukseklik: boyut.height,
    renk: HP_RENK.alis, satisRenk: a.ayrim ? HP_RENK.satis : null,
  });
  const cizgi = (fiyat, renk, kesik) => {
    const y = mumSerisi.priceToCoordinate(fiyat);
    if (y == null) return;
    ctx.strokeStyle = renk;
    ctx.lineWidth = kesik ? 1 : 1.5;
    ctx.setLineDash(kesik ? [6, 4] : []);
    ctx.beginPath(); ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(boyut.width, Math.round(y) + 0.5); ctx.stroke();
  };
  cizgi(p.vah, HP_RENK.deger, true);
  cizgi(p.val, HP_RENK.deger, true);
  cizgi(p.poc, HP_RENK.poc, false);
  ctx.setLineDash([]);
}

const hpKatmani = {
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
            // Çizim her karede çağrılır: hata bir kez bildirilir ve gösterge yeniden kurulana kadar çizilmez
            // (yoksa aynı hata her karede yinelenirdi). Mumlar ve öbür her şey çalışmaya devam eder.
            try { hpGostergeCiz(ctx, mediaSize); } catch (e) { hpGosterge.bozuk = true; hpGostergeBosalt(); hataBildir(HP_KIMLIK, e); }
            ctx.restore();
          });
        },
      }),
    }];
  },
  priceAxisViews() {
    try { return hpGostergeGuncelle()?.satirSayisi ? HP_ETIKETLER : []; }
    catch (e) { hpGosterge.bozuk = true; hpGostergeBosalt(); hataBildir(HP_KIMLIK, e); return []; }
  },
};
mumSerisi.attachPrimitive(hpKatmani);
hpVeri.yuklenince(() => hpKatmani.guncelle(), HP_KIMLIK);

// ─── Menü ────────────────────────────────────────────────────────────────────
// Bilgi satırı: kaç mumun profili, hangi dilimin mumlarından. Yalnızca metin değişince yazılır.
function hpBilgiYaz() {
  const el = document.querySelector("#hp-bilgi");
  if (!el) return;
  let metin = "Kapalı";
  if (gosterge.acik(HP_KIMLIK)) {
    const g = hpGosterge;
    metin = !g.profil ? "Ekranda açılmış mum yok"
      : `Görünen ${g.bit - g.bas + 1} mum` + (g.zd !== durum.zd ? ` · ${g.zd} mumlarından hesaplandı` : "") + (g.bekliyor ? " · ince veri yükleniyor…" : "");
  }
  if (el.textContent !== metin) el.textContent = metin;
}

gosterge.ekle({
  kimlik: HP_KIMLIK, ad: "Görünen Aralığın Hacim Profili", kod: "VRVP", tur: "hacim", sira: 30, varsayilanAcik: false,
  ozet: () => `${hpAyar().satir} satır · VA %${hpAyar().degerAlani}`,
  // Veri baştan kuruldu ya da gösterge açıldı/kapandı: önbellek bırakılır, bir sonraki çizimde hesaplanır.
  kur() {
    hpGosterge.bozuk = false;
    hpGostergeBosalt();
    hpKatmani.guncelle();
    hpBilgiYaz();
  },
  // Yeni mum grafiğe eklenince grafik zaten yeniden çizilir; pencere geride kalmışken açılan mum için de istenir.
  mum() { hpKatmani.guncelle(); },
  tema() { hpKatmani.guncelle(); },
  menu(kap) {
    const satirlar = HP_SATIRLAR.map((n) =>
      `<input class="secenek" type="radio" name="hp-satir" value="${n}" aria-label="${n}">`).join("");
    kap.innerHTML = `<div class="gosterge-bas">
        ${gosterge.anahtar(HP_KIMLIK, "var(--m-uyari)", "Hacim profili")}
        <span class="gosterge-not">görünen aralık</span>
      </div>
      <div class="hp-ayar">
        <span>Satır</span>
        <div id="hp-satir" class="secenekler" title="Fiyat aralığının bölündüğü satır sayısı">${satirlar}</div>
        <label for="hp-deger" title="POC'un çevresinde toplam hacmin bu kadarını taşıyan alan">Değer alanı</label>
        <span class="hp-yuzde">% <input id="hp-deger" type="number" class="girdi kucuk" min="${HP_SINIR.degerAlani[0]}" max="${HP_SINIR.degerAlani[1]}" step="1" inputmode="numeric"></span>
        <label for="hp-genislik" title="En uzun çubuğun (POC) grafiğin genişliğine oranı">Genişlik</label>
        <span class="hp-yuzde">% <input id="hp-genislik" type="number" class="girdi kucuk" min="${HP_SINIR.genislik[0]}" max="${HP_SINIR.genislik[1]}" step="5" inputmode="numeric"></span>
      </div>
      <label class="onay-kap">
        <input id="hp-ayrim" type="checkbox" class="onay-kutu"> Alış / satış ayrımını göster
        <span class="hp-ornek hp-alis"></span><span class="hp-ornek hp-satis"></span>
      </label>
      <p id="hp-bilgi" class="gosterge-not"></p>
      <p class="gosterge-not"><span class="hp-cizgi" style="border-color:var(--m-uyari)"></span>POC: hacmin en çok döndüğü fiyat;
        <span class="hp-cizgi hp-kesik" style="border-color:var(--m-gosterge-1)"></span>VAH / VAL: değer alanının üst ve alt sınırı</p>`;
    dinle(kap.querySelector("#hp-satir"), "change", (e) => hpAyarYaz({ satir: Number(e.target.value) }), HP_KIMLIK);
    // Sayı kutuları: yazarken geçerli her değer anında uygulanır; geçersiz değerde kenar kızarır, kutudan çıkınca ayardaki değere döner.
    for (const [secici, ad] of [["#hp-deger", "degerAlani"], ["#hp-genislik", "genislik"]]) {
      const el = kap.querySelector(secici);
      dinle(el, "input", () => {
        const v = Number(el.value), gecerli = el.value.trim() !== "" && Number.isFinite(v) && v >= HP_SINIR[ad][0] && v <= HP_SINIR[ad][1];
        el.classList.toggle("hatali", !gecerli);
        if (gecerli) hpAyarYaz({ [ad]: v });
      }, HP_KIMLIK);
      dinle(el, "change", () => this.menuYaz(), HP_KIMLIK);
    }
    dinle(kap.querySelector("#hp-ayrim"), "change", (e) => hpAyarYaz({ ayrim: e.target.checked }), HP_KIMLIK);
  },
  menuYaz() {
    const a = hpAyar(), el = (s) => document.querySelector(s);
    document.querySelectorAll('[name="hp-satir"]').forEach((r) => (r.checked = Number(r.value) === a.satir));
    for (const [secici, deger] of [["#hp-deger", a.degerAlani], ["#hp-genislik", a.genislik]]) {
      if (!el(secici)) continue;
      el(secici).value = deger;
      el(secici).classList.remove("hatali");
    }
    if (el("#hp-ayrim")) el("#hp-ayrim").checked = a.ayrim;
    hpBilgiYaz();
  },
});

modulHazir("hacim-profili");
