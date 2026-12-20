"use strict";

// Replay: replay durumu (başlatma, bitirme, oynatma, bir mum geri), veriyi yükleyip konumlama, oturum (sağ sütun),
// alt oynatma şeridi, sağ sütunu aç/kapa, konumu hatırlama ve üst çubuk. js/grafik.js'ten sonra yüklenir: durum,
// grafik, pencere işlevleri oradan gelir.
// Replay, "Replay" düğmesine basıp grafikte bir mum tıklanarak başlar (TradingView'deki gibi).
//
// Parçalar arası haberleşme çekirdekteki olay yoluyla: her yeni mumda "mum", veri ve pencere baştan
// kurulunca "kurulum" yayılır ("pencere" olayını js/grafik.js yayar). Göstergeler, çizimler ve pozisyon
// kutusu bunları dinler; biri hata verse de öbürleri o olayda çalışır.

const KONUM_ANAHTARI = "backtest-replay-konum";
const GECMIS_MUM = 300; // veri başına yakın başlanırsa solda bırakılacak en az mum

// Parite/zaman dilimi/başlangıç değişikliğini engelleyen koşullar (ör. açık işlem). Mesaj döndüren engeller.
// Hata veren bir engel yok sayılır (engellemez).
// Bir mum geri almak (geri()) da engellere bakar: engel olan koşul (açık işlem, bekleyen emir) zamanı geri sarmayı da
// yasaklar; orada kendi mesajı çıkar.
const engeller = [];
// is: "zd" yalnız zaman dilimi değişiyorsa (Tur 49: replay'deki açık işlem bunu engellemez), yoksa tanımsız.
const engelMesaji = (is) => engeller.map((f) => guvenli("engel", f, null)(is)).find(Boolean) || null;
function engelVar(is) {
  const mesaj = engelMesaji(is);
  if (mesaj) { bildir(mesaj, "warning"); durumYaz(); }
  return !!mesaj;
}

// ─── Veri ────────────────────────────────────────────────────────────────────
// file:// altında fetch() yerel dosyayı okuyamaz; <script> etiketi okuyabilir.
function veriYukle(parite, zd) {
  const anahtar = `${parite}_${zd}`;
  if (window.VERI?.[anahtar]) return Promise.resolve(window.VERI[anahtar]);
  // Türetilmiş dilim (30m, 90m, 2h, 6h, 12h, 1W): kaynak dosya yüklenir, mumlar birleştirilip aynı yere konur. Böylece
  // window.VERI'deki dizi bundan sonra dosyadan gelmiş gibi kullanılır (canlı mod, yan bölmeler, hacim profili).
  const kaynak = ZD_KAYNAK[zd];
  if (kaynak) {
    if (typeof zdBirlestir !== "function") return Promise.reject(new Error("zd-birlestir yok"));
    return veriYukle(parite, kaynak).then((m) => {
      if (!window.VERI[anahtar]) window.VERI[anahtar] = zdBirlestir(m, ZD[zd]);
      return window.VERI[anahtar];
    });
  }
  return new Promise((coz, reddet) => {
    const s = document.createElement("script");
    s.src = `veri/${anahtar}.js`;
    s.onload = () => (window.VERI?.[anahtar] ? coz(window.VERI[anahtar]) : reddet(new Error("boş")));
    s.onerror = () => reddet(new Error("yok"));
    document.head.appendChild(s);
  });
}

// Replay saati: açılmış son mumun KAPANIŞ anı. Zaman dilimi değişince yeni dilimde yalnızca
// bu andan önce kapanmış mumlar açılır; yoksa büyük dilimin henüz bitmemiş mumu geleceği sızdırırdı.
const replaySaati = () => durum.mumlar[durum.i][0] + ZD[durum.zd];

// Ulaşılmış an (Tur 49). Dilim değişince son açık mum bu andan önce kapanmış olabilir (3m'de 10:06'dayken 15m'nin son
// kapanan mumu 10:00'da biter). An korunur: geri dönünce aynı yere gelinir, açık işlem bakılmış fiyatlara yeniden
// bakmaz ve son fiyat 10:06'nınkidir. Aradaki yarım mum grafikte durum.olusan olarak çizilir. Yalnız açık işlem ya da
// bekleyen emir varken: işlem yokken replay, eskisi gibi yeni dilimin son kapanan mumundan sürer.
const replayIslemVar = () => durum.replay && typeof acikPozisyon === "function" && !!acikPozisyon();
const replayAni = () => Math.max(replaySaati(), durum.ani ?? -Infinity);

// Bellekteki ince dilimler (inceden kabaya), [t0, t1]'i kapsayanlar.
const INCE_DILIMLER = ["3m", "5m", "15m"];
const inceDiziler = (t0, t1) => INCE_DILIMLER
  .map((z) => ({ m: canli.diziler.get(`${durum.parite}_${z}`) || window.VERI?.[`${durum.parite}_${z}`], sure: ZD[z] }))
  .filter((d) => imKapsar(d, t0, t1));
const inceParcalar = (t0, t1) => imParcalar(inceDiziler(t0, t1), t0, t1);

// Replay'in son fiyatı: ulaşılmış andaki kapanış.
function replaySonFiyat() {
  const kapanis = durum.mumlar[durum.i][4], an = replayAni();
  return an > replaySaati() ? imSonFiyat([...inceDiziler(an, an), { m: durum.mumlar, sure: ZD[durum.zd] }], an) ?? kapanis : kapanis;
}

// Ulaşılmış anı ve yarım mumu kurar (durum.i yerleştikten sonra).
function aniKur(an) {
  durum.ani = an != null && an > replaySaati() ? an : null;
  const sonraki = durum.mumlar[durum.i + 1];
  durum.olusan = durum.ani != null && sonraki && sonraki[0] < durum.ani
    ? imBirlestir(inceParcalar(sonraki[0], Math.min(durum.ani, sonraki[0] + ZD[durum.zd])), sonraki[0]) : null;
}

// Kapanışı verilen andan önce ya da o anda olan son mumun indeksi (ikili arama).
function saatteKonumla(saat) {
  const m = durum.mumlar, sure = ZD[durum.zd];
  let lo = 0, hi = m.length - 1, sonuc = 0;
  while (lo <= hi) {
    const orta = (lo + hi) >> 1;
    if (m[orta][0] + sure <= saat) { sonuc = orta; lo = orta + 1; } else hi = orta - 1;
  }
  return sonuc;
}

// saat: replay açıkken replay saati (bu andan önce kapanmış mumlar açılır).
// merkez: replay kapalıyken ekranın ortasında durması istenen an (parite/zaman dilimi değişince görünüm kaymasın).
async function yukleVeKonumla(parite, zd, saat, merkez) {
  durdur();
  secimIptal();
  let mumlar;
  try {
    mumlar = await veriYukle(parite, zd);
  } catch {
    // 3m/5m forex'te dakikalık veriden ayrı kurulur (--kisa; HistData + önbellekteki Dukascopy günleri, Tur 48).
    const kisa = zd === "3m" || zd === "5m";
    const komut = BINANCE_PARITELERI.has(parite) ? `veri_hazirla.py${kisa ? " 3m 5m" : ""}` : (kisa ? `veri_histdata.py ${parite} --kisa` : `veri_forex.py ${parite}`);
    mesajGoster(`Veri dosyası bulunamadı: veri/${parite}_${ZD_KAYNAK[zd] || zd}.js<br>Proje klasöründe <code>python ${komut}</code> çalıştır.`);
    return;
  }
  // Replay anı bu dilimin mum sınırına denk gelmiyorsa aradaki fiyat ince dilimlerden okunur (Tur 49).
  const islemVar = saat != null && replayIslemVar();
  if (islemVar && saat % ZD[zd] !== 0) await Promise.allSettled(INCE_DILIMLER.map((z) => veriYukle(parite, z)));
  await grafikYerlesti(); // ilk açılışta görünüm, fiyat ekseni yerleştikten sonra ölçülsün (js/grafik.js)
  // Canlı mod bu parite/zaman dilimine daha önce mum eklediyse onun dizisi (dosya + Binance); window.VERI'ye dokunulmaz.
  const dizi = canli.diziler.get(`${parite}_${zd}`) || mumlar;
  if (dizi !== durum.mumlar || parite !== durum.parite || zd !== durum.zd) grafikMumDizisiYaz(dizi, 0);
  mesajGoster("");
  durum.parite = parite;
  mumSerisi.applyOptions({ priceFormat: fiyatSecenegi() }); // parite ondalığı (EURUSD 5)
  saatAdiYaz();
  durum.zd = zd;
  // Eski akış kapanır, yenisi açılır (aynı parite/zaman diliminde açık akış sürer). Eksik mumlar ve akış arkada
  // gelir: buradan sonra await yok, konumlama bitmeden işlenmezler.
  guvenli("canli", canliBaslat)(parite, zd);
  durum.ani = durum.olusan = null;
  if (!durum.replay) {
    durum.i = durum.mumlar.length - 1;
    const hedef = merkez != null ? saatteKonumla(merkez) : null;
    const orta = (g) => hedef ?? durum.i - g / 2 + grafikGorunum.sagBosluk;
    // Genişlik iki kez okunur: grafikte henüz hiç mum yokken (sayfanın ilk açılışı) kütüphane görünen
    // aralığı ancak mumlar verildikten sonra söyler; pencere önce yaklaşık genişlikle kurulur.
    kilitli(() => {
      let g = gorunenGenislik();
      pencereKur(orta(g) - g / 2, orta(g) + g / 2);
      g = gorunenGenislik();
      diziyiGoster(orta(g) - g / 2, orta(g) + g / 2);
      tarihSiniri();
      olay.yay("kurulum");
    });
    durumYaz();
    return;
  }
  durum.i = saat != null ? saatteKonumla(saat) : varsayilanBaslangic();
  // En az bir açılabilir mum ilerisi kalsın (canlı akışın kapanmamış son mumu açılamaz: sonAcilabilir).
  if (saat != null && durum.i >= sonAcilabilir()) durum.i = Math.max(0, sonAcilabilir() - 1);
  // İstenen an verinin başından önceyse (ör. 15m yalnızca son 4 yılı kapsıyor), ilk muma
  // konsaydı solunda hiç geçmiş olmazdı ve grafik tek mumla boş görünürdü. Bu yüzden
  // verinin başından GECMIS_MUM kadar sonrasına konur.
  const ilkKapanis = durum.mumlar[0][0] + ZD[zd];
  if (saat != null && saat < ilkKapanis) {
    durum.i = Math.min(durum.mumlar.length - 1, GECMIS_MUM);
    bildir(`${parite} ${zd} verisi ${zamanYaz(durum.mumlar[0][0])} tarihinde başlıyor. ` +
      `Replay, öncesinde ${GECMIS_MUM} mum geçmiş olsun diye ${zamanYaz(durum.mumlar[durum.i][0])} tarihine alındı.`, "warning");
  }
  aniKur(islemVar ? saat : null);
  kilitli(() => {
    sagaYasla(true);
    tarihSiniri();
    olay.yay("kurulum");
  });
  durumYaz();
}

// İlk açılışta, geçmişi görülebilecek kadar geride bir nokta: verinin ortası.
const varsayilanBaslangic = () => Math.min(durum.mumlar.length - 1, Math.max(300, Math.floor(durum.mumlar.length / 2)));

// ─── Replay'i başlatma ve bitirme ────────────────────────────────────────────
// "Replay"e basınca seçim başlar: fare grafikte gezdikçe o mumun sağı karartılır, tıklanan mum
// replay'in son açık mumu olur. Sürükleyince grafik yine kayar; yalnızca kıpırdamadan tıklama seçer.
const secimDurumu = { l: null, basX: 0, basY: 0 };

function replaySec() {
  if (!durum.mumlar || engelVar()) return;
  durdur();
  olay.yay("baslangicSecimi"); // çizimler imlece döner: yarım kalmış çizim aracı, replay başlayınca ilk tıklamayı yutmasın
  durum.secim = true;
  secimDurumu.l = null;
  $("#grafik").style.cursor = "col-resize";
  $("#replay-sec").classList.add("aktif");
  $("#baslangic-sec").classList.add("aktif");
  // Yönerge şeritte, seçim sürdükçe durur (js/olaylar.js).
  if (typeof seritMesaji === "function") seritMesaji("Replay'in başlayacağı mumu grafikte tıkla. Vazgeçmek için Esc.", "info", 0, "secim");
  else bildir("Replay'in başlayacağı mumu grafikte tıkla. Vazgeçmek için Esc.", "info");
}

function secimIptal() {
  if (!durum.secim) return;
  durum.secim = false;
  secimDurumu.l = null;
  $("#grafik").style.cursor = "";
  $("#replay-sec").classList.toggle("aktif", durum.replay);
  $("#baslangic-sec").classList.remove("aktif");
  if (typeof seritMesajiKaldir === "function") seritMesajiKaldir("secim");
  secimKatmani.guncelle();
}

// Replay'de solda kalması gereken en az geçmiş (göstergeler için): başlangıç da geri alma da bunun altına inmez.
const REPLAY_EN_AZ_GECMIS = 20;

function replayBaslat(l) {
  const son = sonAcilabilir(); // canlı akışın kapanmamış son mumu sayılmaz
  // En az birkaç mum geçmiş (göstergeler için) ve en az bir mum gelecek (ilerlemek için) kalmalı.
  const i = Math.max(Math.min(REPLAY_EN_AZ_GECMIS, son), Math.min(son - 1, Math.round(l)));
  secimIptal();
  durum.replay = true;
  durum.i = i;
  durum.ani = durum.olusan = null;
  oturumSifirla(durum.mumlar[i][0]); // yeni başlangıç = yeni oturum
  kilitli(() => {
    sagaYasla(true);
    tarihSiniri();
    olay.yay("kurulum");
  });
  durumYaz();
}

function replayBitir() {
  if (engelVar()) return;
  durdur();
  oturumSifirla();
  const saat = durum.mumlar[durum.i][0];
  durum.replay = false;
  yukleVeKonumla(durum.parite, durum.zd, null, saat);
}

// ─── Oturum (sağ sütun) ──────────────────────────────────────────────────────
// Replay oturumu: Replay'e basıp başlangıç mumu seçildiği andan Bitir'e ya da yeni bir başlangıca kadar
// (zaman dilimi ya da sayfa yenilemek oturumu bitirmez). Bu oturumda kapanan işlemlerin toplam net R'si, sayısı,
// kazanma oranı (net R > 0) üç sayı olarak, altında işlem listesi sağ sütunda görünür. Net R ortak.js'teki hesapla()
// ile, maliyet düşülmüş (defterdeki sayının aynısı). Açık işlemin anlık R'si katılmaz: henüz sonuç değil.
// Kapanan işlemin hesaba giren alanları burada ayrıca saklanır; defterden sonradan silinen bir işlem
// oturumun gerçekte ne olduğunu değiştirmesin. Sayfa yenilenince kaybolmasın diye, replay konumu gibi,
// tarayıcı deposunda durur: { islemler: [{ id, yon, giris, stop, hedef, cikis, t?, neden? }], baslangic? }
// (t: giriş mumunun açılışı, neden: stop | hedef | elle, baslangic: oturumun ilk mumunun açılışı; üçü Tur 7'de
// eklendi, eski kayıtta yoktur).
const OTURUM_ANAHTARI = "backtest-replay-oturum";
const oturum = (() => {
  const o = kayit.oku(OTURUM_ANAHTARI);
  return Array.isArray(o?.islemler) ? o : { islemler: [] };
})();
const oturumKaydet = () => kayit.yaz(OTURUM_ANAHTARI, oturum);

function oturumSifirla(baslangic = null) {
  oturum.islemler = [];
  if (baslangic != null) oturum.baslangic = baslangic; else delete oturum.baslangic;
  oturumKaydet();
  oturumYaz();
}

// Pozisyon aracı (js/cizim/araclar/pozisyon.js), işlem kapanınca çağırır (islem: deftere yazılan kayıt).
function oturumaEkle(islem) {
  const { id, yon, giris, stop, hedef, cikis, girisT, neden } = islem;
  oturum.islemler.push({ id, yon, giris, stop, hedef, cikis, ...(girisT != null ? { t: girisT } : {}), ...(neden ? { neden } : {}) });
  oturumKaydet();
  oturumYaz();
}

function oturumOzeti() {
  const netler = oturum.islemler.map((i) => hesapla(i).net);
  const kazanan = netler.filter((r) => r > 0).length;
  return { sayi: netler.length, oran: netler.length ? kazanan / netler.length : null, net: netler.reduce((a, r) => a + r, 0), netler };
}

const iki = (n) => String(n).padStart(2, "0");
// "08.01 12:00" (UTC)
const kisaZaman = (t) => { const d = new Date(t * 1000); return `${iki(d.getUTCDate())}.${iki(d.getUTCMonth() + 1)} ${iki(d.getUTCHours())}:${iki(d.getUTCMinutes())}`; };
const rIsaret = (r) => (r > 0.004 ? "arti" : r < -0.004 ? "eksi" : "");
const OTURUM_NEDEN = { stop: "stop", hedef: "hedef", elle: "elle" };

// Yalnızca oturum değişince (sıfırlama, kapanan işlem, replay açılıp kapanınca, sütun açılınca) çağrılır, her mumda değil.
function oturumYaz() {
  const o = oturumOzeti(), el = (ad) => document.querySelector(`[data-oturum="${ad}"]`);
  metinYaz(el("sayi"), String(o.sayi));
  metinYaz(el("oran"), o.oran == null ? "—" : fmtYuzde(o.oran));
  metinYaz(el("net"), o.sayi ? fmtR(o.net) : "0,00R");
  el("net").dataset.isaret = o.sayi ? rIsaret(o.net) : "";
  metinYaz($("#oturum-baslangic"), oturum.baslangic != null && durum.replay ? `Başlangıç ${kisaZaman(oturum.baslangic)}` : durum.replay ? "" : "Başlamadı");
  // Liste: en yeni üstte.
  const ul = $("#islem-liste");
  ul.innerHTML = o.sayi ? oturum.islemler.map((x, k) => {
    const net = o.netler[k], long = x.yon === "long";
    const tarih = [x.t != null ? kisaZaman(x.t) : "", OTURUM_NEDEN[x.neden] || ""].filter(Boolean).join(" ");
    return `<li class="islem-satir"><span class="yon-y ${long ? "arti" : "eksi"}">${long ? "Long" : "Short"}</span>` +
      `<span class="tarih">${kacis(tarih)}</span><span class="r ${rIsaret(net)}">${fmtR(net)}</span></li>`;
  }).reverse().join("")
    : `<li class="bos">${durum.replay ? "Henüz kapanan işlem yok." : "Replay açılınca bu oturumun işlemleri burada listelenir."}</li>`;
}

// Seçim sırasında çizim araçları devre dışı (js/cizim/fare.js durum.secim'e bakar); bu dinleyiciler yakalama
// evresinde çalışır, grafiğin kendi kaydırması ise bozulmaz.
dinle("#grafik", "pointermove", (e) => {
  if (!durum.secim) return;
  const r = $("#grafik").getBoundingClientRect();
  const j = xtenDizi(e.clientX - r.left);
  secimDurumu.l = j == null ? null : Math.max(0, Math.min(durum.i, Math.round(j))); // dizi indeksi
  secimKatmani.guncelle();
}, "replay", true);
dinle("#grafik", "pointerdown", (e) => {
  if (durum.secim) { secimDurumu.basX = e.clientX; secimDurumu.basY = e.clientY; }
}, "replay", true);
dinle("#grafik", "pointerup", (e) => {
  if (!durum.secim || e.button !== 0 || secimDurumu.l == null) return;
  if (Math.hypot(e.clientX - secimDurumu.basX, e.clientY - secimDurumu.basY) > 5) return; // sürükleme
  replayBaslat(secimDurumu.l);
}, "replay", true);
dinle("#grafik", "pointerleave", () => {
  if (durum.secim) { secimDurumu.l = null; secimKatmani.guncelle(); }
}, "replay");

// Seçim görseli: seçilecek mumda dikey çizgi, sağındaki her şey karartılmış.
const secimKatmani = {
  guncelle: () => {},
  attached({ requestUpdate }) { this.guncelle = requestUpdate; },
  detached() {},
  updateAllViews() {},
  paneViews() {
    return [{
      zOrder: () => "top",
      renderer: () => ({
        draw: guvenli("replay", (hedef) => hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
          if (!durum.secim || secimDurumu.l == null) return;
          const x = diziX(secimDurumu.l);
          if (x == null) return;
          const yarim = (diziX(secimDurumu.l + 1) - x) / 2 || 0;
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = renkler().zemin;
          ctx.fillRect(x + yarim, 0, mediaSize.width - x - yarim, mediaSize.height);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "#2962ff"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x + yarim, 0); ctx.lineTo(x + yarim, mediaSize.height); ctx.stroke();
        })),
      }),
    }];
  },
};
mumSerisi.attachPrimitive(secimKatmani);

// ─── Oynatma ─────────────────────────────────────────────────────────────────
// Replay hiçbir zaman kapanmamış muma ilerlemez (Tur 9 eleştirisi): canlı akışın dizinin sonuna eklediği açık mum
// yarım değerle açılır, emir onunla değerlendirilirdi. Sıradaki mum açıksa → tuşu bilgi verir; oynatma DURMAZ, bekler:
// mum kapanıp yenisi gelince (canli.acik değişir) sonraki adımda kendiliğinden açılır.
function ilerle() {
  if (!durum.replay) return bildir("Önce Replay'e bas ve başlangıç mumunu seç.", "info");
  if (durum.i >= sonAcilabilir() && durum.i < durum.mumlar.length - 1) {
    const z = durum.zamanlayici;
    if (!z) return bildir("Sıradaki mum henüz kapanmadı; kapanınca açılabilir.", "info");
    if (!z.bekliyor) { z.bekliyor = true; bildir("Oynatma sıradaki mumun kapanmasını bekliyor.", "info"); }
    return;
  }
  if (durum.zamanlayici) durum.zamanlayici.bekliyor = false;
  if (durum.i >= durum.mumlar.length - 1) {
    durdur();
    if (typeof olayEkle === "function") olayEkle({ baslik: "Verinin sonu", ayrinti: "Bu parite ve zaman diliminde açılacak mum kalmadı" });
    bildir("Verinin sonuna gelindi.", "info");
    return;
  }
  mumAc();
  pencereyiDenetle(); // oynattıkça solda biriken fazlalık atılır
  durumYaz();
}

// Sıradaki mumu (durum.i + 1) açar: grafiğe eklenir, "mum" yayılır (göstergeler, pozisyon, bilgi satırı, risk).
// Replay'in ilerle()'si ve canlı modda kapanıp yenisi başlayan mum aynı yoldan geçer.
function mumAc() {
  durum.i++;
  kilitli(() => {
    yeniMumuGoster(); // pencere son açık mumda bitiyorsa mum grafiğe eklenir (js/grafik.js)
    olay.yay("mum");
  });
}

// ─── Bir mum geri ────────────────────────────────────────────────────────────
// Replay'de açılmış son mumu geri alır (← tuşu). Açık işlem ya da bekleyen emir varken geri alınmaz: dolum, stop ve
// hedef mum mum karara bağlandı, geriye sarılamaz (pozisyon aracı o durumda bir engel koyar). Oturum özetine dokunmaz:
// kapanmış işlemler kapanmış kalır. Grafikten yalnızca o mum çıkar; göstergeler ve çizimler için veri o mumdan baştan
// kurulmuş sayılır ("kurulum" olayı: göstergeler yeniden hesaplar, seçili çizim bırakılır).
function geri() {
  if (!durum.replay) return bildir("Önce Replay'e bas ve başlangıç mumunu seç.", "info");
  durdur();
  if (engelMesaji()) {
    return bildir("Bir mum geri alınamaz: açık işlem ya da bekleyen emir var; dolum, stop ve hedef geriye sarılamaz. " +
      "Önce işlemi kapat ya da emri iptal et.", "warning");
  }
  if (durum.i <= Math.min(REPLAY_EN_AZ_GECMIS, durum.mumlar.length - 1)) {
    return bildir(`Daha geriye gidilemez: replay en az ${REPLAY_EN_AZ_GECMIS} mumluk geçmişle sürer.`, "info");
  }
  durum.ani = null;
  kilitli(() => {
    sonMumuGeriAl(); // js/grafik.js
    olay.yay("kurulum");
  });
  pencereyiDenetle();
  durumYaz();
}

// ─── Oynatma ─────────────────────────────────────────────────────────────────
// Hız alt şeritteki #hiz kaydırıcısından: değeri HIZ_KADEMELERI'nin sırasıdır (0 → 0,5×, 1 → 1×, … 4 → 8×); kat,
// 1× = HIZ_BIR_KAT milisaniyelik mum aralığının katıdır.
// Döngü requestAnimationFrame'dedir (setInterval değil): mum bir karenin başında açılır ve o karede çizilir; bir
// sonraki mumun anı bir öncekinin hedef anına aralık eklenerek bulunur, yani gecikme birikmez (sapma yalnızca kare
// sınırına yuvarlamadır, ortalama tam aralıktır). Geride kalınca (sekme arkadaydı, uzun bir iş) birikmiş adımlar art
// arda açılmaz: tek mum açılır, saat yeniden kurulur. Sekme arkadayken tarayıcı kare üretmez; oynatma o sürece bekler
// (eskiden setInterval arkada saniyede bir mum açıp ekranda görülmeden ilerliyordu) ve öne dönünce kaldığı yerden sürer.
const HIZ_BIR_KAT = 400; // ms / mum (1×)
const HIZ_KADEMELERI = [0.5, 1, 2, 4, 8];
const OYNATMA_TELAFI = 250; // ms: bundan kısa geride kalma telafi edilir (aşağıda oynat)
const hizKat = () => HIZ_KADEMELERI[Math.max(0, Math.min(HIZ_KADEMELERI.length - 1, Math.round(Number($("#hiz").value) || 0)))];
const hizAraligi = () => HIZ_BIR_KAT / hizKat();
// "0,5×", "2×"
const hizMetni = (k) => k.toLocaleString("tr-TR") + "×";
function hizYaz() {
  const m = hizMetni(hizKat());
  metinYaz($("#hiz-yazi"), m);
  if ($("#hiz").getAttribute("aria-valuetext") !== m) $("#hiz").setAttribute("aria-valuetext", m);
}

// Oynat düğmesi oynatma sürerken durdur simgesini gösterir: CSS data-oynuyor'a bakar. Öznitelik yalnızca
// değişince yazılır (durdur her → basışında da çağrılıyor).
function oynatmaSimgesi(oynuyor) {
  const b = $("#oynat"), d = oynuyor ? "1" : "0";
  if (b.dataset.oynuyor === d) return;
  b.dataset.oynuyor = d;
  b.setAttribute("aria-label", oynuyor ? "Durdur" : "Oynat");
}

// durum.zamanlayici oynatma sürerken { kare, hedef } (son istenen karenin kimliği, sonraki mumun anı), yoksa null.
function oynat() {
  if (!durum.replay) return bildir("Önce Replay'e bas ve başlangıç mumunu seç.", "info");
  durdur();
  const o = { kare: 0, hedef: performance.now() + hizAraligi() };
  const adim = guvenli("replay", (simdi) => {
    if (durum.zamanlayici !== o) return;
    // Sonraki kare önce istenir: ilerle hata verse de oynatma sürer (setInterval'daki gibi); durdurursa (verinin
    // sonu) bu istek iptal edilir.
    o.kare = requestAnimationFrame(adim);
    if (simdi < o.hedef) return;
    const aralik = hizAraligi();
    // Tur 44: geride kalma sınırı en az OYNATMA_TELAFI ms. Eskiden tek bir aralık kadar geride kalınca saat yeniden
    // kuruluyordu: 8×'te (50 ms) tek bir takılma (çöp toplama, pencerenin yeniden kurulması) kaybedilen süreyi kalıcı
    // yapıyor, oynatma ölçülen hızın ~%25 altına düşüyordu. Artık kısa takılma sonraki karelerde (karede en çok bir
    // mum) telafi edilir; sekme arkadan dönünce olduğu gibi uzun bekleme yine sıfırlar (birikmiş adımlar açılmaz).
    o.hedef = simdi - o.hedef >= Math.max(aralik, OYNATMA_TELAFI) ? simdi + aralik : o.hedef + aralik;
    ilerle();
  });
  durum.zamanlayici = o;
  o.kare = requestAnimationFrame(adim);
  oynatmaSimgesi(true);
}

function durdur() {
  if (durum.zamanlayici) cancelAnimationFrame(durum.zamanlayici.kare);
  durum.zamanlayici = null;
  oynatmaSimgesi(false);
}

const oynatDurdur = () => (durum.zamanlayici ? durdur() : oynat());

// + / − tuşları: hızı bir kademe değiştirir (kaydırıcının sırasıyla; uçlarda kalır). Oynuyorsa yeni hızla sürer.
function hizKademe(yon) {
  const h = $("#hiz"), once = Math.round(Number(h.value) || 0);
  const k = Math.max(0, Math.min(HIZ_KADEMELERI.length - 1, once + yon));
  if (k === once) return;
  h.value = String(k);
  hizYaz();
  if (durum.zamanlayici) oynat();
}

// ─── Üst çubuk ───────────────────────────────────────────────────────────────
// Grafikteki saatlerin adı paritenin saatine göre (Tur 30): kripto "UTC", forex "NY+7" (seans saati; ortak.js).
function saatAdiYaz() {
  const ad = pariteSaatAdi(durum.parite);
  for (const el of document.querySelectorAll("[data-saat-adi]")) if (el.textContent !== ad) el.textContent = ad;
  const s = document.querySelector(".saat.sayi");
  if (s) s.dataset.ek = `Açılmış son mumun açılış anı (${ad === "UTC" ? "UTC" : "NY+7: New York saati + 7; gün NY 17:00'de kapanır"})`;
  const u = document.querySelector(".utc");
  if (u) u.title = ad === "UTC" ? "Saatler UTC" : "Saatler NY+7 (New York + 7 saat): 00:00 = NY 17:00 kapanışı";
}

const GUN_ADLARI = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
function zamanYaz(sn) {
  const d = new Date(sn * 1000), g = d.toISOString();
  const tarih = `${GUN_ADLARI[d.getUTCDay()]} ${g.slice(8, 10)}.${g.slice(5, 7)}.${g.slice(0, 4)}`;
  return ZD[durum.zd] >= 86400 ? tarih : `${tarih} ${g.slice(11, 16)}`;
}

// Metni yalnızca değişince yazar. durumYaz her mumda çağrılır; aynı metni yeniden yazmak da DOM'u değiştirir
// (gereksiz stil ve yerleşim hesabı; Tur 6'ya kadar sayfada çalışan Tailwind derleyicisi de her DOM değişiminde
// yeniden derliyordu).
function metinYaz(el, metin) {
  if (el.textContent !== metin) el.textContent = metin;
}

// Her mumda çağrılır. classList.toggle(ad, zorla) sınıf zaten istenen hâldeyse özniteliğe hiç yazmaz; öbür
// yazımlar da yalnızca değer değişince yapılır.
let sonReplay = null;
function durumYaz() {
  if (!durum.mumlar) return;
  metinYaz($("#anlik-zaman"), durum.replay ? zamanYaz(durum.mumlar[durum.i][0]) : "");
  // Replay düğmesi replay açıkken (ve başlangıç seçilirken) vurgulu durur: TradingView'deki gibi etkin kip.
  $("#replay-sec").classList.toggle("aktif", durum.replay || durum.secim);
  if (sonReplay !== durum.replay) {
    sonReplay = durum.replay;
    // Alt şerit: replay kapalıyken oynatma düğmeleri pasif, Başlangıç seç öne çıkar.
    $("#serit").dataset.durum = durum.replay ? "acik" : "kapali";
    for (const s of ["#geri", "#oynat", "#sonraki", "#hiz", "#replay-bitir"]) $(s).disabled = !durum.replay;
    $("#baslangic-sec").classList.toggle("dolu", !durum.replay);
    oturumYaz();
  }
  ilerlemeYaz();
  rozetYaz();
  document.querySelectorAll("#zd-secici input").forEach((el) => { if (el.checked !== (el.value === durum.zd)) el.checked = el.value === durum.zd; });
  if ($("#parite").value !== durum.parite) $("#parite").value = durum.parite;
  // Konum hatırlanamazsa sorun değil (kayit.yaz dolu depoda hata vermez).
  kayit.yaz(KONUM_ANAHTARI, { parite: durum.parite, zd: durum.zd, replay: durum.replay, saat: durum.replay ? replayAni() : replaySaati() });
}

// Şeritteki konum çubuğu: verinin başından sonuna; dolu kısım açılmış mumlar, vurgulu kısım bu oturum
// (başlangıç mumundan son açık muma), uç son açık mum. Replay kapalıyken bütün veri açık, uç ve oturum yok.
const ilerlemeOnce = {};
function stilYazDegisirse(el, ad, deger) {
  const k = el.id + ad;
  if (ilerlemeOnce[k] === deger) return;
  ilerlemeOnce[k] = deger;
  el.style[ad] = deger;
}
function ilerlemeYaz() {
  const m = durum.mumlar, son = m.length - 1, oran = (j) => (son > 0 ? (Math.max(0, Math.min(son, j)) / son) * 100 : 0);
  const yuzde = (v) => v.toFixed(3) + "%";
  stilYazDegisirse($("#yol-dolu"), "width", yuzde(oran(durum.i)));
  stilYazDegisirse($("#yol-uc"), "left", yuzde(oran(durum.i)));
  stilYazDegisirse($("#yol-uc"), "display", durum.replay ? "" : "none");
  const ob = $("#yol-oturum"), bas = durum.replay && oturum.baslangic != null ? zamanIndeksiBul(oturum.baslangic) : null;
  stilYazDegisirse(ob, "display", bas == null ? "none" : "");
  if (bas != null) {
    stilYazDegisirse(ob, "left", yuzde(oran(bas)));
    stilYazDegisirse(ob, "width", yuzde(Math.max(0, oran(durum.i) - oran(bas))));
  }
  const y = Math.round(oran(durum.i)), yol = $("#yol");
  if (yol.getAttribute("aria-valuenow") !== String(y)) {
    yol.setAttribute("aria-valuenow", String(y));
    yol.setAttribute("aria-valuetext", durum.replay ? `Verinin %${y}'i açık` : "Bütün veri açık");
  }
  const yil = (t) => String(new Date(t * 1000).getUTCFullYear());
  metinYaz($("#yil-bas"), yil(m[0][0]));
  metinYaz($("#yil-son"), yil(m[son][0]));
}
// Açılış anı t'ye ya da öncesine düşen son mumun indeksi (ikili arama).
function zamanIndeksiBul(t) {
  const m = durum.mumlar;
  let lo = 0, hi = m.length - 1;
  if (t <= m[0][0]) return 0;
  while (lo < hi) { const o = (lo + hi + 1) >> 1; if (m[o][0] <= t) lo = o; else hi = o - 1; }
  return lo;
}

function tarihSiniri() {
  const m = durum.mumlar;
  const g = (sn) => new Date(sn * 1000).toISOString().slice(0, 10);
  $("#baslangic").min = g(m[0][0]);
  $("#baslangic").max = g(m[m.length - 1][0]);
  $("#baslangic").value = g(m[durum.i][0]);
}

function mesajGoster(html) {
  const k = $("#grafik-mesaj");
  k.innerHTML = html ? `<div>${html}</div>` : ""; // tek blok: kutu grid, yoksa her metin parçası ayrı satıra yayılır
  k.hidden = !html;
}

$("#parite").innerHTML = VARSAYILAN_PARITELER.map((p) => `<option value="${p}">${p}</option>`).join("");
$("#zd-secici").innerHTML = Object.keys(ZD).map((z) =>
  `<input class="zd" type="radio" name="zd" value="${z}" aria-label="${z}">`).join("");

// Ekranın ortasındaki an: replay kapalıyken parite/zaman dilimi değişince görünüm buraya döner.
function ekranOrtasi() {
  const r = gorunenDizi();
  if (!r) return null;
  const l = Math.max(0, Math.min(durum.i, Math.round((r.from + r.to) / 2)));
  return durum.mumlar[l][0];
}

// Parite ya da zaman dilimi değişince replay'de replay saati, değilse ekranın ortası korunur.
// Replay'de açık işlem ya da bekleyen emir varken de dilim değişir (Tur 49); parite değişmez.
async function degistir(parite, zd) {
  const yalnizZd = parite === durum.parite;
  if (engelVar(yalnizZd ? "zd" : undefined)) return durumYaz();
  if (yalnizZd && engelMesaji()) {
    // İşlemin sürdüğü an yeni dilimin verisinde yoksa geçilmez: işlem başka bir tarihe sıçrardı.
    durdur();
    const m = await veriYukle(parite, zd).catch(() => null), an = replayAni();
    const j = m ? imIlk(m, ZD[zd], an) : 0;
    if (!m || j <= REPLAY_EN_AZ_GECMIS || j >= m.length) {
      bildir(`${parite} ${zd} verisi bu tarihte yok; işlem açıkken bu dilime geçilemez.`, "warning");
      return durumYaz();
    }
  }
  // Kripto UTC, forex NY+7 saatinde (Tur 30): parite değişince replay saati ve ekranın ortası aynı gerçek ana çevrilir.
  const cevir = (T) => (T == null || parite === durum.parite ? T : pariteSaatCevir(durum.parite, parite, T));
  return yukleVeKonumla(parite, zd, cevir(durum.replay ? (replayIslemVar() ? replayAni() : replaySaati()) : null), cevir(durum.replay ? null : ekranOrtasi()));
}
dinle("#parite", "change", (e) => degistir(e.target.value, durum.zd), "replay");
dinle("#zd-secici", "change", (e) => degistir(durum.parite, e.target.value), "replay");
// Fareyle seçince odak düğmede kalmaz: → tuşu sonraki mumu açsın, sıradaki dilime geçmesin. (Klavyeyle gezerken detail 0.)
dinle("#zd-secici", "click", (e) => { if (e.detail > 0) document.activeElement?.blur(); }, "replay");

// Tarihe git: grafiği o güne kaydırır (pencere oraya yetmiyorsa oraya taşınır). Replay açıkken
// yalnızca geriye; ileri gizli. Tarih kutusu üst çubuktaki takvim düğmesinin açılır kutusunda; gidince kapanır.
dinle("#git", "click", () => {
  const v = $("#baslangic").value;
  if (!v) return bildir("Bir tarih seç.", "warning");
  const saat = Date.parse(v + "T00:00:00Z") / 1000;
  if (durum.replay && saat > durum.mumlar[durum.i][0]) return bildir("Replay'de ileriye gidilemez; o kısım henüz açılmadı.", "warning");
  const hedef = saat < durum.mumlar[0][0] + ZD[durum.zd] ? 0 : saatteKonumla(saat);
  const g = gorunenGenislik();
  gorunumuKur(hedef - g / 2, hedef + g / 2);
  if ($("#tarih-menu").matches(":popover-open")) $("#tarih-menu").hidePopover();
}, "replay");
dinle("#baslangic", "keydown", (e) => { if (e.key === "Enter") $("#git").click(); }, "replay");

// Üst çubuktaki Replay, alt şeritteki "Başlangıç seç" ve Emir bölümündeki "Başlangıç seç" aynı işi yapar: seçimi
// başlatır ya da (seçim sürüyorsa) iptal eder.
const replayDugmesi = () => (durum.secim ? secimIptal() : replaySec());
dinle("#replay-sec", "click", replayDugmesi, "replay");
dinle("#baslangic-sec", "click", replayDugmesi, "replay");
dinle("#replay-bitir", "click", replayBitir, "replay");
dinle("#oynat", "click", oynatDurdur, "replay");
dinle("#sonraki", "click", () => { durdur(); ilerle(); }, "replay");
dinle("#geri", "click", geri, "replay");
dinle("#hiz", "input", () => { hizYaz(); if (durum.zamanlayici) oynat(); }, "replay");
// Hız kaydırıcısı odaktayken oklar onundur (sayfanın → / ← kısayoluna gitmez). Boşluk her yerde oynat/durdurdur.
dinle("#hiz", "keydown", (e) => { if (e.key.startsWith("Arrow")) e.stopPropagation(); }, "replay");

// ─── Canlı mod (Tur 9) ───────────────────────────────────────────────────────
// Dosyadan yüklenen mumların sonuna Binance'ten eksikler eklenir (bnEksikMumlar), sonra kline akışı açılır (bnAkis);
// ağ ayrıntısı js/canli/binance.js'tedir, burada yalnız sözleşmedeki üç işlev kullanılır. binance.js yoksa ya da
// patladıysa sayfa dosya verisiyle eskisi gibi çalışır.
//  - Mumlar parite/zaman dilimi başına canli.diziler'de durur: dosya dizisinin üstüne katılmış, her değişimde YENİ dizi
//    (window.VERI'deki dizi hiç değişmez; dizinin kimliğiyle önbellek tutan modüller, ör. Rolling VWAP, değişimi görür).
//    Aynı parite/zaman dilimi yeniden yüklenince bu dizi kullanılır; gelen mumlar zamanına göre katıldığı için hiçbir
//    mum iki kez eklenmez.
//  - Dizinin son mumu kapanmamış (açık) mum olabilir (canli.acik). Akıştan aynı zamanlı mum gelince son mum yerinde
//    güncellenir (dizi kopyalanmaz; grafikte update, "sonMum": göstergelerin sonMum()'u ya da kur()'u); yeni zamanlı mum
//    gelince önceki kapanmış sayılır ve yeni mum replay'in ilerle()'siyle aynı yoldan (mumAc) açılır. Replay açık muma
//    hiç ilerlemez (ilerle, sonAcilabilir).
//  - Eksikler hep BİR MUM GERİDEN istenir (sonZaman = sondan ikinci mumun açılışı): dosyanın (ya da dizinin) son mumu
//    yazıldığı anda kapanmamış olabilir; böylece kesin değeri de gelir ve yerine geçer. Zaten kapanmışsa aynı değerle
//    değişir; maliyeti tek fazla mum.
//  - Replay açıkken akış sürer ama dizinin yalnız durum.i'den sonrası yenilenir: replay'in gösterdiği, durum.i ve emir
//    değerlendirmesi değişmez (gelecek gizli). Bitir'de görünüm canlı diziye döner.
//  - Binance'e ulaşılamazsa Olaylar'a sayfa boyunca tek uyarı; her "baglandi"da (ilk ve yeniden bağlanma) aradaki boşluk
//    bnEksikMumlar ile doldurulur. Akış bir mumu atlarsa (zaman boşluğu), sekme görünür olunca ve ağ geri gelince de.
//    Dolum başarısızsa artan bekleme (canliDolumHatasi): bekleme sürerken REST'e gidilmez.
// Test kapısı: window.canliTest = { kapali: true } canlı modu kapatır (test/kos.js her sayfaya koyar);
// { eksikMumlar, akis } verilirse bnEksikMumlar / bnAkis yerine onlar kullanılır (test/takimlar/canli.test.js).
const CANLI_TOPLU = 50; // bir seferde bundan çok yeni mum gelirse (uzun kopukluk) mum mum değil, baştan kurulur

const canli = {
  diziler: new Map(), // "PARITE_ZD" → dosya + Binance mumları
  acik: new Map(),    // "PARITE_ZD" → dizinin sonundaki KAPANMAMIŞ mumun açılışı (yoksa kayıt yok); replay ona ilerlemez
  kesin: new Map(),   // "PARITE_ZD" → kesin (kapanmış) değeri gelmiş en yeni mumun açılışı; REST'in açık kaydı onu ezmez
  anahtar: null,      // akışı açık (ya da açılmakta) olan "PARITE_ZD"
  parite: null, zd: null, kaynak: null, // açık akışın parite/zaman dilimi ve kaynağı (görünürlük/çevrimiçi dolumu için)
  akis: null,         // akışın { kapat() }'ı
  kusak: 0,           // her açma/kapamada artar: eski akışın ve isteğin geç gelen cevabı atılır
  bagli: false,
  baglaniyor: false,
  oncedenBagli: false, // bu akış en az bir kez bağlandı: sonraki "baglandi" yeniden bağlanmadır (arada boşluk olabilir)
  eksik: false,       // dizide boşluk olabilir (akış mum atladı, yeniden bağlandı ya da dolum başarısız): rozet "Eksik veri"
  dolduruluyor: 0,    // eksik mum isteği süren kuşak (0: yok)
  tekrarDoldur: false,
  uyarildi: false,    // "Binance'e ulaşılamadı" uyarısı sayfa boyunca bir kez
  // Dolum hatasında bekleme (akıştan bağımsız, sayfa boyunca: sunucu/IP düzeyinde). Bekleme bitene kadar REST'e gidilmez;
  // bitince zamanlayıcı o anki akışın boşluğunu doldurur.
  hata: 0,            // art arda başarısız dolum sayısı (başarıda 0)
  bekleBitis: 0,      // Date.now() bundan küçükse REST'e gidilmez
  bekleZaman: 0,      // bekleme bitince dolduran zamanlayıcı
  yasak: false,       // son hata 418 (IP yasağı): çevrimiçi olayı beklemeyi kısaltmaz
  yasakYazildi: false, // 418 Olaylar'a sayfa boyunca bir kez
};

function canliKaynak() {
  if (!BINANCE_PARITELERI.has(durum.parite)) return null; // forex (EURUSD): canlı veri yok
  const t = window.canliTest;
  if (t?.kapali) return null;
  if (t && typeof t.eksikMumlar === "function" && typeof t.akis === "function") return t;
  if (typeof bnEksikMumlar === "function" && typeof bnAkis === "function") return { eksikMumlar: bnEksikMumlar, akis: bnAkis };
  return null;
}

const canliAnahtar = (parite, zd) => `${parite}_${zd}`;
const canliTaban = (anahtar) => canli.diziler.get(anahtar) || window.VERI?.[anahtar] || null;
const canliGecerli = (m) => Array.isArray(m) && m.length >= 6 && m.slice(0, 6).every((v) => Number.isFinite(v));
// Mumun kopyası: [t,a,y,d,k,h] ya da 7. alan (alıcı hacmi, Tur 11) varsa ve sonluysa [t,a,y,d,k,h,alici].
const canliMumu = (g) => (g.length >= 7 && Number.isFinite(g[6]) ? g.slice(0, 7) : g.slice(0, 6));
const canliAyni = (a, b) => a.length === b.length && a.every((v, j) => v === b[j]);

// Gösterilen dizinin son mumu canlı akışın kapanmamış mumu mu (durum.parite/zd'ye göre).
function canliSonAcik() {
  const m = durum.mumlar, t = canli.acik.get(canliAnahtar(durum.parite, durum.zd));
  return t != null && !!m?.length && m[m.length - 1][0] === t;
}
// Replay'in açabileceği son mumun indeksi: dizinin sonu kapanmamış mumsa ondan bir önceki.
const sonAcilabilir = () => durum.mumlar.length - 1 - (canliSonAcik() ? 1 : 0);

// Gelen mumları dizi'ye zamanına göre katar: aynı zamanlı mum yerine geçer, sondakinden yenisi eklenir, daha eskisi
// (dizide karşılığı yoksa) yok sayılır. dizi değişmez. Değişiklik yoksa null; varsa { dizi (yeni dizi), ilk (yerine
// geçen ilk eski mumun indeksi; yoksa Infinity), eklenen }.
function canliBirlestir(dizi, gelen) {
  const n0 = dizi.length;
  let yeni = null, ilk = Infinity, eklenen = 0;
  for (const g of gelen || []) {
    if (!canliGecerli(g)) continue;
    const m = canliMumu(g), d = yeni || dizi;
    if (!d.length || m[0] > d[d.length - 1][0]) { (yeni ||= dizi.slice()).push(m); eklenen++; continue; }
    let k = d.length - 1;
    while (k > 0 && d[k][0] > m[0]) k--;
    if (d[k][0] !== m[0] || canliAyni(d[k], m)) continue;
    (yeni ||= dizi.slice())[k] = m;
    if (k < n0) ilk = Math.min(ilk, k);
  }
  return yeni && { dizi: yeni, ilk, eklenen };
}

// kapali: kesin (kapanmış) mumlar; acikMum: kapanmamış son mum ya da null. Kesin değeri gelmiş bir mum sonradan gelen
// açık kayıtla (ör. yeniden bağlanınca geç dönen REST cevabı) değiştirilmez; dizinin sonundan eski bir "açık" kayıt da
// atılır (ondan yeni bir mum varsa o mum kapanmıştır).
function canliEkle(anahtar, kapali, acikMum) {
  const taban = canliTaban(anahtar);
  if (!taban) return;
  const gelen = (kapali || []).filter(canliGecerli);
  let kesin = canli.kesin.get(anahtar) ?? -Infinity;
  for (const g of gelen) kesin = Math.max(kesin, g[0]);
  if (kesin > -Infinity) canli.kesin.set(anahtar, kesin);
  if (canli.acik.get(anahtar) <= kesin) canli.acik.delete(anahtar);
  let sonT = taban.length ? taban[taban.length - 1][0] : -Infinity;
  for (const g of gelen) sonT = Math.max(sonT, g[0]);
  if (canliGecerli(acikMum) && acikMum[0] > kesin && acikMum[0] >= sonT) {
    gelen.push(acikMum);
    canli.acik.set(anahtar, acikMum[0]);
  }
  if (!gelen.length) return;
  // Hızlı yol (akışın her mesajı, ~2 sn'de bir): yalnız son mum değişiyorsa ve dizi canlı modun kendi dizisiyse
  // (window.VERI'deki değil) son mum YERİNDE değişir: dizi kopyalanmaz, kimliği aynı kalır. Kimlikle önbellek tutan
  // Rolling VWAP son mumu kesinleşmiş saymaz (rvwap.js). Replay bu diziyi gösteriyor ve son muma kadar açtıysa yerinde
  // değiştirilmez (açılmış mum değişmesin): kopya yolunda replay dalı açılmışları korur.
  const n0 = taban.length;
  if (gelen.length === 1 && n0 && gelen[0][0] === taban[n0 - 1][0] && canli.diziler.get(anahtar) === taban &&
      !(durum.replay && durum.mumlar === taban && durum.i >= n0 - 1)) {
    const m = canliMumu(gelen[0]);
    if (canliAyni(taban[n0 - 1], m)) return;
    taban[n0 - 1] = m;
    if (durum.mumlar && anahtar === canliAnahtar(durum.parite, durum.zd)) canliUygula(taban, { dizi: taban, ilk: n0 - 1, eklenen: 0, yerinde: true });
    return;
  }
  const s = canliBirlestir(taban, gelen);
  if (!s) return;
  canli.diziler.set(anahtar, s.dizi);
  if (durum.mumlar && anahtar === canliAnahtar(durum.parite, durum.zd)) canliUygula(taban, s);
}

// Değişen diziyi ekrana yansıtır. Görünüm diziyle eşleşmiyorsa (ör. replay bitip yeniden yükleniyor) yalnız saklanır;
// yükleme bitince canli.diziler'den okunur.
function canliUygula(taban, s) {
  const n0 = taban.length;
  if (durum.replay) {
    if (durum.mumlar.length !== n0) return;
    if (s.yerinde) {
      // Değişen son mum replay'in açtıklarının ötesinde (canliEkle bunu sağlar): gizli kuyrukta yerinde güncellenir.
      if (durum.mumlar !== taban && n0 - 1 > durum.i) durum.mumlar[n0 - 1] = s.dizi[n0 - 1];
      return;
    }
    const acilan = durum.i + 1;
    grafikMumDizisiYaz(durum.mumlar.slice(0, acilan).concat(s.dizi.slice(acilan)), acilan);
    if (s.eklenen) durumYaz(); // konum çubuğu verinin yeni sonuna göre
    return;
  }
  if (durum.mumlar !== taban || durum.i !== n0 - 1) return;
  if (s.ilk < n0 - 1 || s.eklenen > CANLI_TOPLU) return canliBastanKur(s);
  grafikMumDizisiYaz(s.dizi, s.ilk);
  if (s.ilk === n0 - 1) {
    // Göstergeler "sonMum"u dinler (js/gosterge/cekirdek.js): sonMum() yolu olan ucuz günceller, olmayan kur()'lanır.
    kilitli(() => {
      sonMumuYenile(); // js/grafik.js
      olay.yay("sonMum");
    });
  }
  for (let k = 0; k < s.eklenen; k++) mumAc();
  if (s.eklenen) {
    $("#baslangic").max = new Date(durum.mumlar[durum.i][0] * 1000).toISOString().slice(0, 10);
    pencereyiDenetle();
    durumYaz();
  }
}

// Çok mum birden ya da sondan önceki bir mum değişti: veri baştan kurulur. Kullanıcı geri kaydırmadıysa görünüm sağa
// yaslanır, kaydırdıysa aynı yerde kalır.
function canliBastanKur({ dizi, ilk }) {
  const r = gorunenDizi(), sagda = !r || !isFinite(r.to) || r.to >= durum.i - 0.5;
  grafikMumDizisiYaz(dizi, ilk);
  durum.i = dizi.length - 1;
  kilitli(() => {
    if (sagda) sagaYasla(true);
    else { pencereKur(r.from, r.to); diziyiGoster(r.from, r.to); }
    tarihSiniri();
    olay.yay("kurulum");
  });
  durumYaz();
}

// yukleVeKonumla çağırır. Aynı parite/zaman diliminin akışı açıksa sürer.
async function canliBaslat(parite, zd) {
  const anahtar = canliAnahtar(parite, zd);
  if (canli.anahtar === anahtar) return rozetYaz();
  canliKapat();
  const kaynak = canliKaynak();
  if (!kaynak) return rozetYaz();
  const kusak = canli.kusak;
  Object.assign(canli, { anahtar, parite, zd, kaynak, baglaniyor: true, eksik: true });
  rozetYaz();
  await canliDoldur(kusak, kaynak, parite, zd);
  if (kusak !== canli.kusak) return;
  const sarili = (f) => guvenli("canli", (...a) => { if (kusak === canli.kusak) f(...a); });
  try {
    const akis = kaynak.akis(parite, zd, {
      mum: sarili((m, kapandi) => canliMum(kaynak, parite, zd, m, kapandi)),
      durum: sarili((ad) => canliDurum(kaynak, parite, zd, ad)),
    });
    if (kusak !== canli.kusak) guvenli("canli", () => akis?.kapat())();
    else canli.akis = akis;
  } catch (e) {
    canliUlasilamadi(e);
  }
}

function canliKapat() {
  canli.kusak++;
  const akis = canli.akis;
  Object.assign(canli, {
    anahtar: null, parite: null, zd: null, kaynak: null, akis: null, bagli: false, baglaniyor: false, oncedenBagli: false,
    eksik: false, dolduruluyor: 0, tekrarDoldur: false,
  });
  if (akis) guvenli("canli", () => akis.kapat())();
}

// O anki akışın boşluğunu ister (bekleme zamanlayıcısı, sekme görünür olunca, ağ geri gelince).
function canliTazele() {
  if (canli.anahtar && canli.kaynak) canliDoldur(canli.kusak, canli.kaynak, canli.parite, canli.zd);
}

// Eksik mumları ister ve katar. Bir istek sürerken yenisi istenirse o bitince bir kez daha istenir. Bekleme süresinde
// (önceki dolum başarısız) REST'e gidilmez: süre bitince zamanlayıcı ister.
async function canliDoldur(kusak, kaynak, parite, zd) {
  if (canli.dolduruluyor === kusak) { canli.tekrarDoldur = true; return; }
  if (Date.now() < canli.bekleBitis) return;
  canli.dolduruluyor = kusak;
  try {
    do {
      canli.tekrarDoldur = false;
      const anahtar = canliAnahtar(parite, zd), taban = canliTaban(anahtar);
      if (!taban?.length) return;
      const sonZaman = taban.length > 1 ? taban[taban.length - 2][0] : taban[0][0] - 1; // bir mum geriden (yukarıda)
      let sonuc;
      try {
        sonuc = await kaynak.eksikMumlar(parite, zd, sonZaman);
      } catch (e) {
        if (kusak === canli.kusak) canliDolumHatasi(e);
        return;
      }
      if (kusak !== canli.kusak) return;
      canli.hata = 0;
      canli.yasak = false;
      canli.eksik = false;
      canliEkle(anahtar, sonuc?.kapali || [], sonuc?.acik || null);
      rozetYaz();
    } while (canli.tekrarDoldur && kusak === canli.kusak);
  } finally {
    if (canli.dolduruluyor === kusak) canli.dolduruluyor = 0;
  }
}

// Dolum başarısız: artan bekleme 2, 4, 8 … en çok 60 sn (Retry-After daha uzunsa o). 418 (IP yasağı): en az 5 dk ya da
// Retry-After, Olaylar'a sayfa boyunca bir kez. Hatanın alanları js/canli/binance.js'ten: durum (HTTP kodu; ağ
// hatasında 0), bekleSn (Retry-After ya da null). Test kapısı: canliTest.beklemeMs bir "saniye"nin ms'si (varsayılan 1000).
const CANLI_BEKLE_EN_COK = 60, CANLI_YASAK_EN_AZ = 300;
function canliDolumHatasi(e) {
  canli.hata++;
  canli.eksik = true;
  const yasak = e?.durum === 418, ra = Number.isFinite(e?.bekleSn) && e.bekleSn > 0 ? e.bekleSn : 0;
  const sn = yasak ? Math.max(CANLI_YASAK_EN_AZ, ra) : Math.max(Math.min(CANLI_BEKLE_EN_COK, 2 ** canli.hata), ra);
  const birim = Number.isFinite(window.canliTest?.beklemeMs) ? window.canliTest.beklemeMs : 1000;
  canli.yasak = yasak;
  canli.bekleBitis = Date.now() + sn * birim;
  clearTimeout(canli.bekleZaman);
  canli.bekleZaman = setTimeout(guvenli("canli", () => { canli.bekleZaman = 0; canliTazele(); }), sn * birim);
  if (yasak && !canli.yasakYazildi && typeof olayEkle === "function") {
    canli.yasakYazildi = true;
    olayEkle({ baslik: "Binance IP yasağı (418)", tur: "uyari",
      ayrinti: `Binance bu bağlantıyı geçici olarak engelledi; eksik mumlar ${Math.ceil(sn / 60)} dk sonra yeniden istenecek.` });
  }
  canliUlasilamadi(e);
}

function canliMum(kaynak, parite, zd, m, kapandi) {
  if (!canliGecerli(m)) return;
  const anahtar = canliAnahtar(parite, zd), taban = canliTaban(anahtar);
  if (!taban?.length) return;
  // Akış bir mumu atladıysa arası istenir (bekleme süresinde istenmez); o cevap bu mumu da getirir.
  if (m[0] > taban[taban.length - 1][0] + ZD[zd]) {
    if (!canli.eksik) { canli.eksik = true; rozetYaz(); }
    return void canliDoldur(canli.kusak, kaynak, parite, zd);
  }
  if (kapandi) canliEkle(anahtar, [m], null);
  else canliEkle(anahtar, [], m);
}

function canliDurum(kaynak, parite, zd, ad) {
  if (ad === "baglandi") {
    canli.bagli = true;
    canli.baglaniyor = false;
    if (canli.oncedenBagli) canli.eksik = true; // kopukluk boyunca kapanan mumlar REST'ten gelene kadar
    canli.oncedenBagli = true;
    // Bağlanana kadar kapanan mum (ilk bağlantıda REST cevabından sonra, yeniden bağlanınca kopukluk boyunca) akışta
    // yeniden gelmez: boşluk ve son mumun kesin değeri REST'ten.
    canliDoldur(canli.kusak, kaynak, parite, zd);
  } else {
    canli.bagli = false;
    canli.baglaniyor = false;
  }
  rozetYaz();
}

function canliUlasilamadi(e) {
  canli.baglaniyor = false;
  if (!canli.uyarildi) {
    canli.uyarildi = true;
    bildir(`Binance'e ulaşılamadı${e?.message ? ` (${e.message})` : ""}. Grafik dosyadaki veriyle çalışıyor; ` +
      "bağlantı gelince eksik mumlar eklenir.", "warning");
  }
  rozetYaz();
}

// Uyku/arka plan: sekme görünür olunca boşluk istenir (bekleme süresine uyar). Ağ geri gelince bekleme kısalır (418
// değilse) ve istenir.
dinle(document, "visibilitychange", () => { if (!document.hidden) canliTazele(); }, "canli");
dinle(window, "online", () => {
  if (!canli.yasak) { canli.bekleBitis = 0; clearTimeout(canli.bekleZaman); canli.bekleZaman = 0; }
  canliTazele();
}, "canli");

// Üst çubuktaki durum rozeti (#canli-rozet): Canlı (akış bağlı, boşluk yok), Eksik veri (bağlı ama aradaki mumlar henüz
// alınamadı), Bağlanıyor, Bağlantı yok, Replay (replay açıkken).
const CANLI_ROZET = {
  canli: ["Canlı", "Binance'ten canlı akış"],
  eksik: ["Eksik veri", "Akış bağlı ama aradaki mumlar henüz alınamadı; yeniden deneniyor"],
  baglaniyor: ["Bağlanıyor", "Binance'e bağlanılıyor"],
  yok: ["Bağlantı yok", "Binance'e bağlanılamadı: grafik dosyadaki veriyle"],
  replay: ["Replay", "Replay açık: canlı mumlar verinin sonuna eklenir, gösterilmez"],
  dosya: ["Geçmiş veri", "Forex: canlı akış yok, grafik Dukascopy geçmiş verisiyle (veri_forex.py ile güncellenir)"],
};
function rozetYaz() {
  const el = $("#canli-rozet");
  if (!el) return;
  const d = durum.replay ? "replay" : forexMi(durum.parite) ? "dosya" : canli.bagli ? (canli.eksik ? "eksik" : "canli") : canli.baglaniyor ? "baglaniyor" : "yok";
  if (el.dataset.durum === d) return;
  el.dataset.durum = d;
  const [yazi, ipucu] = CANLI_ROZET[d];
  metinYaz(el.querySelector(".canli-yazi") || el, yazi);
  el.dataset.ipucu = ipucu;
  el.setAttribute("aria-label", `Bağlantı: ${yazi}`);
}

// ─── Sağ sütun ───────────────────────────────────────────────────────────────
const sagSutunAcik = () => !$("#masa").classList.contains("sag-kapali");
function sagSutunDugmeYaz() {
  const acik = sagSutunAcik() || !!$("#sag-panel").firstElementChild;
  const d = $("#sag-dugme"), yazi = acik ? "Sağ paneli kapat" : "Sağ paneli aç";
  d.setAttribute("aria-pressed", String(acik));
  d.setAttribute("aria-expanded", String(acik));
  d.setAttribute("aria-label", yazi);
  d.dataset.ipucu = yazi;
}
function sagSutun(acik, kaydet = false) {
  $("#masa").classList.toggle("sag-kapali", !acik);
  if (kaydet && ayar.sagSutun !== acik) { ayar.sagSutun = acik; ayarKaydet(); }
  sagSutunDugmeYaz();
  olay.yay("sagPanel");
}
dinle("#sag-dugme", "click", () => {
  if ($("#sag-panel").firstElementChild) pencere.kapat();
  else sagSutun(!sagSutunAcik(), true);
}, "replay");
olay.dinle("sagYuva", sagSutunDugmeYaz, "replay");
sagSutun(ayar.sagSutun === true);

// Klavye: → sonraki mum, ← bir mum geri, Boşluk oynat/durdur, + / − hız, R Replay, Esc başlangıç seçimini bırakır.
// Yazı kutusundayken ve açık bir bileşen (açılır kutu, pencere) varken çalışmaz: tuş oraya aittir.
dinle(document, "keydown", (e) => {
  if (e.target.closest?.("input, select, textarea") || bilesenAcik()) return;
  if (e.key === "Escape" && durum.secim) secimIptal();
  else if (e.key === "ArrowRight") { e.preventDefault(); durdur(); ilerle(); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); geri(); }
  else if (e.key === " ") { e.preventDefault(); oynatDurdur(); }
  // + / −: Ctrl ile tarayıcının yakınlaştırmasıdır, ona dokunulmaz (kisayolaKapali). Sayısal tuş takımındakiler de aynı.
  else if ((e.key === "+" || e.key === "-") && !kisayolaKapali(e)) { e.preventDefault(); hizKademe(e.key === "+" ? 1 : -1); }
  // R: Replay düğmesiyle aynı: kapalıyken başlangıç seçimini başlatır, açıkken geriye yeni başlangıç seçtirir,
  // seçim sürüyorsa bırakır.
  else if (e.key?.toLowerCase() === "r" && !kisayolaKapali(e)) { e.preventDefault(); replayDugmesi(); }
}, "replay");

// ─── Başlat ──────────────────────────────────────────────────────────────────
// Sayfanın sonundaki betik, bütün dosyalar yüklendikten sonra çağırır: göstergeler, çizimler ve pozisyon
// ilk "kurulum" olayından önce dinlemeye başlamış olur.
// Kaldığı yerden: replay açıksa aynı replay saatine döner. Eski sürümün kaydında "replay" alanı
// yok; o sürüm hep replay'deydi, o yüzden yoksa açık sayılır (yarım kalmış bir işlem kaybolmasın).
function baslat() {
  temaUygula();
  hizYaz();
  oturumYaz();
  const k = kayit.oku(KONUM_ANAHTARI);
  if (k && ZD[k.zd] && VARSAYILAN_PARITELER.includes(k.parite)) {
    durum.replay = k.replay !== false;
    durum.parite = k.parite; // açık işlem bu paritenin çizimlerinde aranır (yukleVeKonumla)
    return yukleVeKonumla(k.parite, k.zd, durum.replay ? k.saat : null);
  }
  return yukleVeKonumla(durum.parite, durum.zd, null);
}

modulHazir("replay");
