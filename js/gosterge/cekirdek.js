"use strict";

// Gösterge kaydı, üst çubuktaki Göstergeler penceresi, grafikteki gösterge satırları ve ayar paneli. Her gösterge kendi dosyasındadır (vwap.js, rvwap.js, …)
// ve kendini gosterge.ekle(tanim) ile buraya ekler; menü ve olaylar kayıttan yürür. Yeni gösterge eklemek:
// bir dosya yazmak ve replay.html'e bir <script> satırı eklemek.
//
// Tanım:
//   kimlik, ad, sira        kimlik ayarın anahtarıdır; sira listedeki yeridir (küçük olan üstte)
//   kod, tur                kısa kod (pencerede sağda, grafikteki satırda; örn. "VWAP") ve tür (GOSTERGE_TURLERI)
//   ozet()                  grafikteki satırda kodun yanındaki kısa özet (örn. "Gün", "20")
//   bolmeSerisi()           ayrı bölmede çiziliyorsa o bölmedeki bir seri: satır o bölmenin üstüne konur
//   acildi()                kullanıcı göstergeyi grafiğe ekledi (kur()'dan sonra; sayfa açılışında çağrılmaz)
//   varsayilanAcik          ilk açılışta açık mı (kullanıcı hiç dokunmadıysa)
//   kur()                   veri baştan kuruldu ya da gösterge açıldı/kapandı: hesapla, pencerenin dilimini
//                           grafiğe ver (kapalıysa grafikten boşalt)
//   pencere()               grafiğe verilen dilim kaydı (yalnızca açıkken çağrılır)
//   mum()                   replay'de yeni mum açıldı (yalnızca açıkken çağrılır)
//   sonMum()                canlı mod: açılmış son mum (durum.i) yerinde değişti (kapanmamış mum; dizinin kimliği
//                           aynı kalabilir). Yalnızca açıkken çağrılır; tanımda yoksa yerine kur() çağrılır (doğru
//                           ama pahalı: akışın her mesajında bütün hesap). Ucuz yol son mumun değerini günceller.
//   menu(kap)               ayar bölümünü kap'ın içine kurar (ayar panelinde gösterilir)
//   menuYaz()               kontrolleri ayardan yeniden yazar (zaman dilimi değişince)
//   tema(r)                 tema değişti (r: renkler())
// kimlik ve ad dışındakiler isteğe bağlıdır.
//
// Yalıtım: her göstergenin her çağrısı ayrı korunur. Bir gösterge hata verirse yalnızca o durur; öbür
// göstergeler, mumlar ve açık işlemin stop/hedef kontrolü o olayda yine çalışır.
//
// Açık/kapalı durumu ayar.gosterge[kimlik]'te durur; gizli gösterge hesaplanmaz ve grafiğe verilmez.

// Eski sürüm VWAP ve Rolling VWAP'ın açık/kapalı durumunu ayar.vwap / ayar.rvwap'ta tutuyordu; açılışta
// yeni yerine taşınır (kullanıcının seçimi kaybolmaz).
if (!ayar.gosterge || typeof ayar.gosterge !== "object" || Array.isArray(ayar.gosterge)) ayar.gosterge = {};
for (const k of ["vwap", "rvwap"]) {
  if (typeof ayar[k] === "boolean" && typeof ayar.gosterge[k] !== "boolean") ayar.gosterge[k] = ayar[k];
  delete ayar[k];
}

// Göstergelerin ortak hesabı: mumun tipik fiyatı.
const tipik = (m) => (m[2] + m[3] + m[4]) / 3;

// Göstergenin bir işlevini korumalı çağırır; hata o göstergenin adına bildirilir.
function gostergeCagir(g, islev, ...args) {
  if (typeof g[islev] !== "function") return undefined;
  try { return g[islev](...args); } catch (e) { hataBildir(g.kimlik, e); return undefined; }
}

// Gösterge türleri: pencerenin solundaki listede bu sırayla çıkar; tanımdaki tur bunlardan biridir.
const GOSTERGE_TURLERI = [
  ["ort", "Hareketli ortalamalar"],
  ["bant", "Bantlar ve kanallar"],
  ["trend", "Trend ve stop"],
  ["hacim", "Hacim ve VWAP"],
  ["osilator", "Osilatörler ve momentum"],
  ["volatilite", "Volatilite"],
  ["akis", "Akış ve likidasyon"],
  ["seans", "Seanslar ve zaman"],
];

const gosterge = {
  liste: [], // tanımlar, sira'ya göre
  renk: {},  // kimlik → çizgi örneğinin rengi (anahtar() çağrısından)

  bul: (kimlik) => gosterge.liste.find((g) => g.kimlik === kimlik) || null,

  ekle(tanim) {
    if (!tanim?.kimlik) throw new Error("Gösterge tanımında kimlik yok");
    gostergeAyarBolumu(tanim.kimlik)?.remove(); // aynı kimlikle yeniden kayıt: ayar bölümü yeniden kurulur
    gosterge.liste = [...gosterge.liste.filter((g) => g.kimlik !== tanim.kimlik), tanim]
      .sort((a, b) => (a.sira ?? 1000) - (b.sira ?? 1000));
    gostergeMenusuKur();
    // Veri bu dosya yüklenmeden hazır olduysa ilk kurulum kaçmıştır.
    if (durum.mumlar) gostergeCagir(tanim, "kur");
  },

  // Seçili: kullanıcı grafiğe eklemiş (pencerede anahtarı açık, grafikte satırı var).
  secili(kimlik) {
    const kayitli = ayar.gosterge[kimlik];
    return typeof kayitli === "boolean" ? kayitli : !!gosterge.bul(kimlik)?.varsayilanAcik;
  },
  // Gizli: seçili ama grafikteki satırın gözüyle geçici olarak saklanmış.
  gizli: (kimlik) => !!ayar.gostergeGizli?.[kimlik],
  // Açık: hesaplanır ve çizilir. Göstergeler yalnız buna bakar.
  acik: (kimlik) => gosterge.secili(kimlik) && !gosterge.gizli(kimlik),

  // Ekleme/kaldırma: kaldırılan gösterge grafikten boşaltılır, eklenen hesaplanıp verilir (göstergenin kur()'u).
  // Eklenen gösterge gizli kalmaz.
  acKapat(kimlik, acik) {
    const onceden = gosterge.acik(kimlik);
    ayar.gosterge[kimlik] = !!acik;
    if (ayar.gostergeGizli) delete ayar.gostergeGizli[kimlik];
    ayarKaydet();
    gostergeYenidenKur(kimlik);
    const g = gosterge.bul(kimlik);
    if (acik && !onceden && g && durum.mumlar) gostergeCagir(g, "acildi");
  },

  // Gözle gizle / göster: seçim değişmez, yalnız çizim durur ya da geri gelir.
  gizle(kimlik, gizli) {
    ayar.gostergeGizli = { ...(ayar.gostergeGizli || {}) };
    if (gizli) ayar.gostergeGizli[kimlik] = true; else delete ayar.gostergeGizli[kimlik];
    ayarKaydet();
    gostergeYenidenKur(kimlik);
  },

  favori: (kimlik) => Array.isArray(ayar.gostergeFavori) && ayar.gostergeFavori.includes(kimlik),
  favoriDegistir(kimlik) {
    const f = Array.isArray(ayar.gostergeFavori) ? ayar.gostergeFavori.filter((k) => k !== kimlik) : [];
    if (!gosterge.favori(kimlik)) f.push(kimlik);
    ayar.gostergeFavori = f;
    ayarKaydet();
    gostergeListesiYaz();
  },

  // Göstergenin ayar bölümündeki ad satırı: çizgi renginde küçük örnek ve ad. Ekleme/kaldırma anahtarı artık
  // Göstergeler penceresinin satırındadır; burada yalnızca renk kaydedilir (pencere ve grafikteki satır da kullanır).
  // renk: Masa değişkeni ("var(--m-gosterge-1)") verilir ki tema değişince örnek de değişsin.
  anahtar: (kimlik, renk, ad) => {
    gosterge.renk[kimlik] = renk;
    return `<span class="anahtar-kap"><span class="cizgi-ornek" style="background:${renk}"></span><span class="anahtar-ad">${kacis(ad)}</span></span>`;
  },

  // Ayar panelini açar (sağ sütunda; js/bilesen/pencere.js). Ayar bölümü kalıcı bir öğedir: kapanınca saklandığı
  // yere döner, yani denetimler ve kimlikleri hep sayfadadır.
  ayarAc(kimlik) {
    const g = gosterge.bul(kimlik), bolum = gostergeAyarBolumu(kimlik);
    if (!g || !bolum || typeof pencere === "undefined") return null;
    $("#gosterge-menu")?.hidePopover?.();
    gostergeCagir(g, "menuYaz");
    bolum.hidden = false;
    let p = null;
    const tamam = yaziDugme({ yazi: "Tamam", birincil: true, tikla: () => p?.kapat() });
    p = pencere.ac({
      baslik: `${g.ad} · Ayarlar`, genislik: 360, icerik: bolum, altSag: tamam,
      kapaninca() {
        bolum.hidden = true;
        $("#gosterge-ayarlar")?.appendChild(bolum);
        gostergeLejantYaz();
      },
    });
    return p;
  },
};

const gostergeTur = (g) => (GOSTERGE_TURLERI.some(([k]) => k === g.tur) ? g.tur : "hacim");
const gostergeKod = (g) => g.kod || g.ad;
const gostergeAyarBolumu = (kimlik) => document.querySelector(`[data-gosterge-ayar="${CSS.escape(kimlik)}"]`);

function gostergeYenidenKur(kimlik) {
  const g = gosterge.bul(kimlik);
  if (g && durum.mumlar) gostergeCagir(g, "kur");
  gostergeMenusunuYaz();
}

// ─── Göstergeler penceresi ───────────────────────────────────────────────────
// Üst çubuktaki Göstergeler düğmesi ortada bir pencere açar: başlık ve açık gösterge sayısı, arama kutusu, solda
// kişisel listeler (Favoriler, Bütün göstergeler, Grafikteki) ve gösterge türleri, sağda türlere ayrılmış liste. Her
// satırda yıldız (favori), ad, kısa kod, ayar düğmesi (grafikteyse) ve ekleme anahtarı (#<kimlik>-ac) vardır; satırın
// boş yerine tıklamak da anahtarı çevirir. Göstergenin kendi ayarları (menu(kap)) gizli bir saklama yerinde kurulur
// ve ayar panelinde gösterilir.
const gp = { filtre: "hepsi", ara: "" };

const GP_IKON = {
  yildiz: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.1l5-.7z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  hepsi: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16V9M8 16V5M12 16v-5M16 16V7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  grafik: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 14.5l4-5 3 3 4-6.5 4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  ayar: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 7.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  goz: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="10" cy="10" r="2.3" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  gozKapali: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 7.5C5 9.5 7.3 11 10 11s5-1.5 6.5-3.5M6 10.3l-1.3 2M10 11v2.4M14 10.3l1.3 2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  cop: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 6h10M8 6V4.5h4V6M6.5 6l.7 10h5.6l.7-10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  kapat: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
};

// Pencerenin iskeleti bir kez kurulur; liste ve sayılar her değişimde yeniden yazılır.
function gpIskeletKur(menu) {
  if (menu.querySelector(".gp-govde")) return;
  menu.innerHTML = `<div class="gp-bas">
      <h2 class="gp-baslik">Göstergeler</h2>
      <span id="gp-sayac" class="gp-sayac" title="Grafikteki gösterge sayısı"></span>
      <button type="button" class="d kare gp-kapat" popovertarget="gosterge-menu" popovertargetaction="hide" aria-label="Kapat">${GP_IKON.kapat}</button>
    </div>
    <div class="gp-ara-kap">
      <input id="gp-ara" type="search" class="girdi gp-ara" placeholder="Ara" aria-label="Gösterge ara" autocomplete="off" spellcheck="false">
    </div>
    <div class="gp-govde">
      <nav id="gp-yan" class="gp-yan" aria-label="Gösterge listeleri"></nav>
      <div class="gp-sag">
        <div class="gp-sutunlar"><span>Adı</span></div>
        <div id="gp-liste" class="gp-liste"></div>
      </div>
    </div>`;
  dinle(menu.querySelector("#gp-ara"), "input", (e) => { gp.ara = e.target.value; gostergeListesiYaz(); }, "gosterge");
  dinle(menu.querySelector("#gp-yan"), "click", (e) => {
    const b = e.target.closest("[data-gp-filtre]");
    if (!b) return;
    gp.filtre = b.dataset.gpFiltre;
    gostergeListesiYaz();
  }, "gosterge");
  // Satır: yıldız favoriyi, ayar düğmesi paneli açar; satırın kalanı anahtarı çevirir (anahtarın kendisi change ile).
  dinle(menu.querySelector("#gp-liste"), "click", (e) => {
    const satir = e.target.closest("[data-gosterge]");
    if (!satir) return;
    const kimlik = satir.dataset.gosterge;
    if (e.target.closest(".gp-yildiz")) return gosterge.favoriDegistir(kimlik);
    if (e.target.closest(".gp-ayar")) return gosterge.ayarAc(kimlik);
    if (e.target.closest("input, label")) return;
    gosterge.acKapat(kimlik, !gosterge.secili(kimlik));
  }, "gosterge");
  dinle(menu.querySelector("#gp-liste"), "change", (e) => {
    const kimlik = e.target.dataset?.gostergeAc;
    if (kimlik) gosterge.acKapat(kimlik, e.target.checked);
  }, "gosterge");
  // Açık bir ayar paneli kapanır: açık kalsa pencereye yapılan ilk tık yalnızca onu kapatırdı (panelin "dışarı tık"
  // kuralı). Açılınca odak arama kutusunda. Liste açılmadan önce (beforetoggle eşzamanlıdır) yazılır: açıldıktan
  // sonra yazılsa, hemen yapılan bir tıkın basışı ile bırakışı arasında satır yenilenip tık boşa gidebilirdi.
  dinle(menu, "beforetoggle", (e) => {
    if (e.newState !== "open") return;
    if (typeof pencere !== "undefined") pencere.kapat();
    gostergeListesiYaz();
  }, "gosterge");
  dinle(menu, "toggle", (e) => {
    if (e.newState === "open" && !menu.contains(document.activeElement)) menu.querySelector("#gp-ara").focus({ preventScroll: true });
  }, "gosterge");
}

// Yandaki listeler: kişisel üç liste ve sayılarıyla türler (yalnız göstergesi olan türler).
function gpYanYaz() {
  const yan = $("#gp-yan");
  if (!yan) return;
  const say = (f) => gosterge.liste.filter(f).length;
  const dugme = (filtre, ad, ikon, sayi) => `<button type="button" class="gp-filtre${gp.filtre === filtre ? " secili" : ""}"
      data-gp-filtre="${filtre}" aria-pressed="${gp.filtre === filtre}">${ikon ? `<span class="gp-filtre-ikon">${ikon}</span>` : ""}
      <span class="gp-filtre-ad">${kacis(ad)}</span>${sayi != null ? `<span class="gp-filtre-sayi">${sayi}</span>` : ""}</button>`;
  yan.innerHTML = `<div class="gp-yan-baslik">Kişisel</div>
    ${dugme("favori", "Favoriler", GP_IKON.yildiz, say((g) => gosterge.favori(g.kimlik)))}
    ${dugme("hepsi", "Bütün göstergeler", GP_IKON.hepsi, gosterge.liste.length)}
    ${dugme("grafikte", "Grafikteki", GP_IKON.grafik, say((g) => gosterge.secili(g.kimlik)))}
    <div class="gp-yan-baslik">Gösterge türleri</div>
    ${GOSTERGE_TURLERI.map(([k, ad]) => { const n = say((g) => gostergeTur(g) === k); return n ? dugme(k, ad, "", n) : ""; }).join("")}`;
}

// Liste: filtreye ve aramaya uyan göstergeler, türlerine göre başlıklar altında (gösterge sırasıyla).
function gostergeListesiYaz() {
  const liste = $("#gp-liste");
  if (!liste) return;
  gpYanYaz();
  const sayac = $("#gp-sayac");
  if (sayac) sayac.textContent = `${gosterge.liste.filter((g) => g.kimlik && gosterge.secili(g.kimlik)).length} açık`;
  const kucuk = (m) => m.toLocaleLowerCase("tr-TR").replace(/ı/g, "i");
  const ara = kucuk(gp.ara.trim());
  const uyar = (g) => {
    if (ara && !kucuk(`${g.ad} ${gostergeKod(g)}`).includes(ara)) return false;
    if (gp.filtre === "hepsi") return true;
    if (gp.filtre === "favori") return gosterge.favori(g.kimlik);
    if (gp.filtre === "grafikte") return gosterge.secili(g.kimlik);
    return gostergeTur(g) === gp.filtre;
  };
  const html = [];
  for (const [tur, turAd] of GOSTERGE_TURLERI) {
    const grup = gosterge.liste.filter((g) => gostergeTur(g) === tur && uyar(g));
    if (!grup.length) continue;
    html.push(`<div class="gp-grup-baslik">${kacis(turAd)}</div>`);
    for (const g of grup) {
      const secili = gosterge.secili(g.kimlik), fav = gosterge.favori(g.kimlik);
      const renk = gosterge.renk[g.kimlik] || "var(--m-yazi2)";
      html.push(`<div class="gp-satir${secili ? " secili" : ""}" data-gosterge="${g.kimlik}">
        <button type="button" class="gp-yildiz${fav ? " favori" : ""}" aria-pressed="${fav}" aria-label="${fav ? "Favorilerden çıkar" : "Favorilere ekle"}" title="${fav ? "Favorilerden çıkar" : "Favorilere ekle"}">${GP_IKON.yildiz}</button>
        <span class="cizgi-ornek" style="background:${renk}"></span>
        <span class="gp-ad">${kacis(g.ad)}</span>
        <span class="gp-kod">${kacis(gostergeKod(g))}</span>
        ${gostergeAyarBolumu(g.kimlik) ? `<button type="button" class="gp-ayar" aria-label="${kacis(g.ad)} ayarları" title="Ayarlar"${secili ? "" : " hidden"}>${GP_IKON.ayar}</button>` : ""}
        <input id="${g.kimlik}-ac" type="checkbox" role="switch" class="anahtar" data-gosterge-ac="${g.kimlik}" aria-label="${kacis(g.ad)} grafikte"${secili ? " checked" : ""}>
      </div>`);
    }
  }
  if (!html.length) html.push(`<p class="gp-bos">${gp.filtre === "favori" && !ara ? "Favori yok: satırdaki yıldızla ekle." : "Uyan gösterge yok."}</p>`);
  // Odak listedeki bir anahtardaysa yeniden yazımdan sonra aynı anahtara döner (klavyeyle gezinme bozulmasın).
  const odak = document.activeElement?.closest?.("#gp-liste") ? document.activeElement.id : "";
  liste.innerHTML = html.join("");
  if (odak) document.getElementById(odak)?.focus({ preventScroll: true });
}

// Göstergelerin ayar bölümleri: kayıttan, gizli saklama yerine (#gosterge-ayarlar). Her yeni kayıtta baştan kurulur
// (birkaç gösterge var; ucuz). Açık bir ayar panelindeki bölüm yerinde kalır.
function gostergeMenusuKur() {
  const menu = $("#gosterge-menu");
  if (!menu) return;
  gpIskeletKur(menu);
  let saklama = $("#gosterge-ayarlar");
  if (!saklama) {
    saklama = document.createElement("div");
    saklama.id = "gosterge-ayarlar";
    saklama.hidden = true;
    document.body.appendChild(saklama);
  }
  for (const g of gosterge.liste) {
    if (typeof g.menu !== "function" || gostergeAyarBolumu(g.kimlik)) continue;
    const kap = document.createElement("div");
    kap.className = "gosterge-ayar";
    kap.dataset.gostergeAyar = g.kimlik;
    kap.hidden = true;
    saklama.appendChild(kap);
    gostergeCagir(g, "menu", kap);
  }
  gostergeMenusunuYaz();
}

// Kontroller ayar deposundan doldurulur. Zaman dilimi değişince VWAP dönemi ve otomatik pencere de
// değişebildiği için her kurulumda yeniden yazılır.
function gostergeMenusunuYaz() {
  for (const g of gosterge.liste) gostergeCagir(g, "menuYaz");
  gostergeListesiYaz();
  gostergeLejantYaz();
}

// Ayar bölümünde bir denetim değişince grafikteki satırın özeti de yenilenir.
for (const tur of ["change", "input"]) {
  dinle(document, tur, (e) => { if (e.target.closest?.("[data-gosterge-ayar]")) gostergeLejantYaz(); }, "gosterge");
}

// ─── Grafikteki gösterge satırları ───────────────────────────────────────────
// Grafiğin sol üstünde, grafiğe eklenmiş her gösterge için bir satır: renk örneği, kısa kod, özet (tanımın ozet()'i;
// örn. "Gün", "20"). Üstüne gelince gizle/göster, ayarlar ve kaldır düğmeleri çıkar. Ayrı bölmede çizilen göstergenin
// (tanımın bolmeSerisi()'i bir seri döndürür) satırı o bölmenin sol üstüne konur. Sağdaki küçük düğme listeyi daraltır.
// Bir karede birden çok istek tek yazıma iner. Kare gelmezse (görünmeyen sekme, kare üretmeyen gömülü görünüm) kısa bir
// zamanlayıcı yazar; hangisi önce gelirse o yazar.
let gostergeLejantSirada = false;
function gostergeLejantYaz() {
  if (gostergeLejantSirada) return;
  gostergeLejantSirada = true;
  const yaz = () => { if (!gostergeLejantSirada) return; gostergeLejantSirada = false; gostergeLejantHemenYaz(); };
  requestAnimationFrame(yaz);
  setTimeout(yaz, 150);
}

function gostergeLejantHemenYaz() {
  const alan = $("#grafik-alan");
  if (!alan) return;
  let kap = $("#gosterge-lejant");
  if (!kap) {
    kap = document.createElement("div");
    kap.id = "gosterge-lejant";
    kap.className = "gosterge-lejant";
    alan.appendChild(kap);
  }
  const secili = gosterge.liste.filter((g) => gosterge.secili(g.kimlik));
  const daralt = !!ayar.gostergeLejantDar;
  const alanUst = alan.getBoundingClientRect().top;
  const satir = (g) => {
    const gizli = gosterge.gizli(g.kimlik), renk = gosterge.renk[g.kimlik] || "var(--m-yazi2)";
    const ozet = gizli ? "" : String(gostergeCagir(g, "ozet") ?? "");
    const ayarVar = !!gostergeAyarBolumu(g.kimlik);
    return `<div class="gl-satir${gizli ? " gizli" : ""}" data-gosterge="${g.kimlik}">
      <span class="cizgi-ornek" style="background:${renk}"></span>
      <span class="gl-kod">${kacis(gostergeKod(g))}</span>${ozet ? ` <span class="gl-ozet">${kacis(ozet)}</span>` : ""}
      <span class="gl-dugmeler">
        <button type="button" class="gl-dugme" data-gl="goz" title="${gizli ? "Göster" : "Gizle"}" aria-label="${kacis(g.ad)}: ${gizli ? "göster" : "gizle"}">${gizli ? GP_IKON.gozKapali : GP_IKON.goz}</button>
        ${ayarVar ? `<button type="button" class="gl-dugme" data-gl="ayar" title="Ayarlar" aria-label="${kacis(g.ad)}: ayarlar">${GP_IKON.ayar}</button>` : ""}
        <button type="button" class="gl-dugme" data-gl="kaldir" title="Kaldır" aria-label="${kacis(g.ad)}: kaldır">${GP_IKON.cop}</button>
      </span>
    </div>`;
  };
  // Ayrı bölmedeki göstergeler o bölmenin üstüne; kalanlar ana bölmede alt alta.
  const ana = [], bolmede = [];
  for (const g of secili) {
    let ust = null;
    if (!gosterge.gizli(g.kimlik)) {
      try {
        const el = gostergeCagir(g, "bolmeSerisi")?.getPane?.()?.getHTMLElement?.();
        const r = el?.getBoundingClientRect();
        if (r && r.height > 0) ust = Math.round(r.top - alanUst) + 4;
      } catch { ust = null; }
    }
    (ust == null ? ana : bolmede).push({ g, ust });
  }
  // İçerik değişmediyse yeniden yazılmaz (yalnız bölme satırlarının yeri güncellenir): yeniden yazım, bir tıkın basışı
  // ile bırakışı arasına düşerse tık boşa giderdi.
  const html = `<div class="gl-ana${daralt ? " dar" : ""}">${daralt ? "" : ana.map(({ g }) => satir(g)).join("")}
      ${secili.length ? `<button type="button" class="gl-daralt" data-gl="daralt" title="${daralt ? "Gösterge listesini aç" : "Gösterge listesini gizle"}"
        aria-label="${daralt ? "Gösterge listesini aç" : "Gösterge listesini gizle"}" aria-expanded="${!daralt}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${daralt ? "M6 4l4 4-4 4" : "M4 6l4 4 4-4"}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>${daralt ? `<span>${secili.length}</span>` : ""}</button>` : ""}
    </div>${daralt ? "" : bolmede.map(({ g }) => `<div class="gl-bolme" data-gl-bolme="${g.kimlik}">${satir(g)}</div>`).join("")}`;
  if (kap.dataset.html !== html) {
    kap.innerHTML = html;
    kap.dataset.html = html;
  }
  for (const { g, ust } of bolmede) {
    const el = kap.querySelector(`[data-gl-bolme="${CSS.escape(g.kimlik)}"]`);
    if (el && el.style.top !== `${ust}px`) el.style.top = `${ust}px`;
  }
}

dinle(document, "click", (e) => {
  const d = e.target.closest?.("#gosterge-lejant [data-gl]");
  if (!d) return;
  if (d.dataset.gl === "daralt") {
    ayar.gostergeLejantDar = !ayar.gostergeLejantDar;
    ayarKaydet();
    return gostergeLejantYaz();
  }
  const kimlik = d.closest("[data-gosterge]")?.dataset.gosterge;
  if (!kimlik) return;
  if (d.dataset.gl === "goz") gosterge.gizle(kimlik, !gosterge.gizli(kimlik));
  else if (d.dataset.gl === "ayar") gosterge.ayarAc(kimlik);
  else if (d.dataset.gl === "kaldir") gosterge.acKapat(kimlik, false);
}, "gosterge");

// Bölme yükseklikleri değişince (pencere boyutu, bölme ayıracı sürüklendi, yeni bölme) satırlar yerine taşınır.
if (typeof ResizeObserver === "function" && $("#grafik")) new ResizeObserver(() => gostergeLejantYaz()).observe($("#grafik"));
dinle(document, "pointerup", () => gostergeLejantYaz(), "gosterge");

// ─── Olaylar ─────────────────────────────────────────────────────────────────
olay.dinle("kurulum", () => {
  for (const g of gosterge.liste) gostergeCagir(g, "kur");
  gostergeMenusunuYaz();
}, "gosterge");
olay.dinle("pencere", () => { for (const g of gosterge.liste) if (gosterge.acik(g.kimlik)) gostergeCagir(g, "pencere"); }, "gosterge");
olay.dinle("mum", () => { for (const g of gosterge.liste) if (gosterge.acik(g.kimlik)) gostergeCagir(g, "mum"); }, "gosterge");
olay.dinle("sonMum", () => {
  for (const g of gosterge.liste) if (gosterge.acik(g.kimlik)) gostergeCagir(g, typeof g.sonMum === "function" ? "sonMum" : "kur");
}, "gosterge");
olay.dinle("tema", (r) => { for (const g of gosterge.liste) gostergeCagir(g, "tema", r); }, "gosterge");

modulHazir("gosterge");
