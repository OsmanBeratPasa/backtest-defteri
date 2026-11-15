"use strict";

// Replay: replay durumu (başlatma, bitirme, oynatma, bir mum geri), veriyi yükleyip konumlama, oturum özeti, konumu
// hatırlama ve üst çubuk. js/grafik.js'ten sonra yüklenir: durum, grafik, pencere işlevleri oradan gelir.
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
const engelMesaji = () => engeller.map((f) => guvenli("engel", f, null)()).find(Boolean) || null;
function engelVar() {
  const mesaj = engelMesaji();
  if (mesaj) { bildir(mesaj, "warning"); durumYaz(); }
  return !!mesaj;
}

// ─── Veri ────────────────────────────────────────────────────────────────────
// file:// altında fetch() yerel dosyayı okuyamaz; <script> etiketi okuyabilir.
function veriYukle(parite, zd) {
  const anahtar = `${parite}_${zd}`;
  if (window.VERI?.[anahtar]) return Promise.resolve(window.VERI[anahtar]);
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
  try {
    durum.mumlar = await veriYukle(parite, zd);
  } catch {
    mesajGoster(`Veri dosyası bulunamadı: veri/${parite}_${zd}.js<br>Proje klasöründe <code>python veri_hazirla.py</code> çalıştır.`);
    return;
  }
  mesajGoster("");
  durum.parite = parite;
  durum.zd = zd;
  if (!durum.replay) {
    durum.i = durum.mumlar.length - 1;
    const hedef = merkez != null ? saatteKonumla(merkez) : null;
    const orta = (g) => hedef ?? durum.i - g / 2 + 15;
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
  if (saat != null && durum.i >= durum.mumlar.length - 1) durum.i = durum.mumlar.length - 2; // en az bir mum ilerisi kalsın
  // İstenen an verinin başından önceyse (ör. 15m yalnızca son 4 yılı kapsıyor), ilk muma
  // konsaydı solunda hiç geçmiş olmazdı ve grafik tek mumla boş görünürdü. Bu yüzden
  // verinin başından GECMIS_MUM kadar sonrasına konur.
  const ilkKapanis = durum.mumlar[0][0] + ZD[zd];
  if (saat != null && saat < ilkKapanis) {
    durum.i = Math.min(durum.mumlar.length - 1, GECMIS_MUM);
    bildir(`${parite} ${zd} verisi ${zamanYaz(durum.mumlar[0][0])} tarihinde başlıyor. ` +
      `Replay, öncesinde ${GECMIS_MUM} mum geçmiş olsun diye ${zamanYaz(durum.mumlar[durum.i][0])} tarihine alındı.`, "warning");
  }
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
  bildir("Replay'in başlayacağı mumu grafikte tıkla. Vazgeçmek için Esc.", "info");
}

function secimIptal() {
  if (!durum.secim) return;
  durum.secim = false;
  secimDurumu.l = null;
  $("#grafik").style.cursor = "";
  $("#replay-sec").classList.toggle("aktif", durum.replay);
  $("#baslangic-sec").classList.remove("aktif");
  secimKatmani.guncelle();
}

// Replay'de solda kalması gereken en az geçmiş (göstergeler için): başlangıç da geri alma da bunun altına inmez.
const REPLAY_EN_AZ_GECMIS = 20;

function replayBaslat(l) {
  const son = durum.mumlar.length - 1;
  // En az birkaç mum geçmiş (göstergeler için) ve en az bir mum gelecek (ilerlemek için) kalmalı.
  const i = Math.max(Math.min(REPLAY_EN_AZ_GECMIS, son), Math.min(son - 1, Math.round(l)));
  secimIptal();
  durum.replay = true;
  durum.i = i;
  oturumSifirla(); // yeni başlangıç = yeni oturum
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

// ─── Oturum özeti ────────────────────────────────────────────────────────────
// Replay oturumu: Replay'e basıp başlangıç mumu seçildiği andan Bitir'e ya da yeni bir başlangıca kadar
// (zaman dilimi ya da sayfa yenilemek oturumu bitirmez). Bu oturumda kapanan işlemlerin sayısı, kazanma
// oranı (net R > 0) ve toplam net R yüzen replay çubuğunda sürekli görünür. Net R ortak.js'teki hesapla()
// ile, maliyet düşülmüş (defterdeki sayının aynısı). Açık işlemin anlık R'si katılmaz: henüz sonuç değil.
// Kapanan işlemin hesaba giren alanları burada ayrıca saklanır; defterden sonradan silinen bir işlem
// oturumun gerçekte ne olduğunu değiştirmesin. Sayfa yenilenince kaybolmasın diye, replay konumu gibi,
// tarayıcı deposunda durur.
const OTURUM_ANAHTARI = "backtest-replay-oturum";
const oturum = (() => {
  const o = kayit.oku(OTURUM_ANAHTARI);
  return Array.isArray(o?.islemler) ? o : { islemler: [] };
})();
const oturumKaydet = () => kayit.yaz(OTURUM_ANAHTARI, oturum);

function oturumSifirla() {
  oturum.islemler = [];
  oturumKaydet();
  oturumYaz();
}

// Pozisyon aracı (js/cizim/araclar/pozisyon.js), işlem kapanıp deftere yazılınca çağırır (islem: deftere yazılan kayıt).
function oturumaEkle(islem) {
  const { id, yon, giris, stop, hedef, cikis } = islem;
  oturum.islemler.push({ id, yon, giris, stop, hedef, cikis });
  oturumKaydet();
  oturumYaz();
}

function oturumOzeti() {
  const netler = oturum.islemler.map((i) => hesapla(i).net);
  const kazanan = netler.filter((r) => r > 0).length;
  return { sayi: netler.length, oran: netler.length ? kazanan / netler.length : null, net: netler.reduce((a, r) => a + r, 0) };
}

// Yalnızca oturum değişince (sıfırlama, kapanan işlem) çağrılır, her mumda değil.
function oturumYaz() {
  const o = oturumOzeti(), el = (ad) => document.querySelector(`[data-oturum="${ad}"]`);
  metinYaz(el("sayi"), `${o.sayi} işlem`);
  metinYaz(el("oran"), fmtYuzde(o.oran));
  metinYaz(el("net"), o.sayi ? fmtR(o.net) : "—");
  const r = o.sayi ? renk(o.net) : "";
  for (const s of ["text-success", "text-error"]) el("net").classList.toggle(s, s === r);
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
function ilerle() {
  if (!durum.replay) return bildir("Önce Replay'e bas ve başlangıç mumunu seç.", "info");
  if (durum.i >= durum.mumlar.length - 1) {
    durdur();
    bildir("Verinin sonuna gelindi.", "info");
    return;
  }
  durum.i++;
  kilitli(() => {
    yeniMumuGoster(); // pencere son açık mumda bitiyorsa mum grafiğe eklenir (js/grafik.js)
    olay.yay("mum");
  });
  pencereyiDenetle(); // oynattıkça solda biriken fazlalık atılır
  durumYaz();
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
  kilitli(() => {
    sonMumuGeriAl(); // js/grafik.js
    olay.yay("kurulum");
  });
  pencereyiDenetle();
  durumYaz();
}

// ─── Oynatma ─────────────────────────────────────────────────────────────────
// Hız #hiz seçicisinden: değeri 1× = HIZ_BIR_KAT milisaniyelik mum aralığının katıdır (0,5× 2× 4× 8×).
// Döngü requestAnimationFrame'dedir (setInterval değil): mum bir karenin başında açılır ve o karede çizilir; bir
// sonraki mumun anı bir öncekinin hedef anına aralık eklenerek bulunur, yani gecikme birikmez (sapma yalnızca kare
// sınırına yuvarlamadır, ortalama tam aralıktır). Geride kalınca (sekme arkadaydı, uzun bir iş) birikmiş adımlar art
// arda açılmaz: tek mum açılır, saat yeniden kurulur. Sekme arkadayken tarayıcı kare üretmez; oynatma o sürece bekler
// (eskiden setInterval arkada saniyede bir mum açıp ekranda görülmeden ilerliyordu) ve öne dönünce kaldığı yerden sürer.
const HIZ_BIR_KAT = 400; // ms / mum (1×)
const hizAraligi = () => HIZ_BIR_KAT / (Number($("#hiz").value) || 1);

// Oynat düğmesi oynatma sürerken durdur simgesini gösterir: CSS data-oynuyor'a bakar. Öznitelik yalnızca
// değişince yazılır (durdur her → basışında da çağrılıyor).
function oynatmaSimgesi(oynuyor) {
  const b = $("#oynat"), d = oynuyor ? "1" : "0";
  if (b.dataset.oynuyor !== d) b.dataset.oynuyor = d;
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
    o.hedef = simdi - o.hedef >= aralik ? simdi + aralik : o.hedef + aralik;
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

// + / − tuşları: hızı bir kademe değiştirir (seçicinin sırasıyla; uçlarda kalır). Oynuyorsa yeni hızla sürer.
function hizKademe(yon) {
  const h = $("#hiz"), k = Math.max(0, Math.min(h.options.length - 1, h.selectedIndex + yon));
  if (k === h.selectedIndex) return;
  h.selectedIndex = k;
  if (durum.zamanlayici) oynat();
}

// ─── Üst çubuk ───────────────────────────────────────────────────────────────
function zamanYaz(sn) {
  const g = new Date(sn * 1000).toISOString();
  const tarih = `${g.slice(8, 10)}.${g.slice(5, 7)}.${g.slice(0, 4)}`;
  return durum.zd === "1D" ? tarih : `${tarih} ${g.slice(11, 16)}`;
}

// Metni yalnızca değişince yazar. durumYaz her mumda çağrılır; aynı metni yeniden yazmak da DOM'u değiştirir
// (gereksiz stil ve yerleşim hesabı; Tur 6'ya kadar sayfada çalışan Tailwind derleyicisi de her DOM değişiminde
// yeniden derliyordu).
function metinYaz(el, metin) {
  if (el.textContent !== metin) el.textContent = metin;
}

// Her mumda çağrılır. classList.toggle(ad, zorla) sınıf zaten istenen hâldeyse özniteliğe hiç yazmaz.
function durumYaz() {
  if (!durum.mumlar) return;
  metinYaz($("#anlik-zaman"), durum.replay ? zamanYaz(durum.mumlar[durum.i][0]) : "");
  // Replay düğmesi replay açıkken (ve başlangıç seçilirken) mavi durur: TradingView'deki gibi etkin kip.
  $("#replay-sec").classList.toggle("aktif", durum.replay || durum.secim);
  $("#replay-kontrol").classList.toggle("hidden", !durum.replay);
  $("#replay-kontrol").classList.toggle("flex", durum.replay);
  document.querySelectorAll("#zd-secici input").forEach((el) => (el.checked = el.value === durum.zd));
  $("#parite").value = durum.parite;
  // Konum hatırlanamazsa sorun değil (kayit.yaz dolu depoda hata vermez).
  kayit.yaz(KONUM_ANAHTARI, { parite: durum.parite, zd: durum.zd, replay: durum.replay, saat: replaySaati() });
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
  k.innerHTML = html;
  k.classList.toggle("hidden", !html);
  k.classList.toggle("grid", !!html);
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
function degistir(parite, zd) {
  if (engelVar()) return durumYaz();
  return yukleVeKonumla(parite, zd, durum.replay ? replaySaati() : null, durum.replay ? null : ekranOrtasi());
}
dinle("#parite", "change", (e) => degistir(e.target.value, durum.zd), "replay");
dinle("#zd-secici", "change", (e) => degistir(durum.parite, e.target.value), "replay");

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

// Üst çubuktaki Replay ve yüzen çubuktaki "Başlangıç seç" aynı işi yapar: seçimi başlatır ya da (seçim
// sürüyorsa) iptal eder. Replay kapalıyken yüzen çubuk görünmez, yalnızca üstteki düğme vardır.
const replayDugmesi = () => (durum.secim ? secimIptal() : replaySec());
dinle("#replay-sec", "click", replayDugmesi, "replay");
dinle("#baslangic-sec", "click", replayDugmesi, "replay");
dinle("#replay-bitir", "click", replayBitir, "replay");
dinle("#oynat", "click", oynatDurdur, "replay");
dinle("#sonraki", "click", () => { durdur(); ilerle(); }, "replay");
dinle("#hiz", "change", () => { if (durum.zamanlayici) oynat(); }, "replay");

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
  oturumYaz();
  const k = kayit.oku(KONUM_ANAHTARI);
  if (k && ZD[k.zd] && VARSAYILAN_PARITELER.includes(k.parite)) {
    durum.replay = k.replay !== false;
    return yukleVeKonumla(k.parite, k.zd, durum.replay ? k.saat : null);
  }
  return yukleVeKonumla(durum.parite, durum.zd, null);
}

modulHazir("replay");
