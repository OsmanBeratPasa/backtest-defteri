"use strict";

// Long/Short pozisyon aracı (iki tür: long, short), sağ sütundaki Emir bölümü (strateji seçimi dahil) ve olayları.
// Long/Short pozisyon kutusu = backtest işlemi. Görünüm TradingView'in pozisyon aracı gibi, ama burada kutu
// gerçek bir emir verir: emir dolar, stop ya da hedefe değince kapanır ve deftere yazılır.
//
// Kurallar (ILERLEME.md "Kararlar"; hesabın kendisi js/hesap/emir.js'te, burada yalnızca çağrılır):
//  1. Kutu her zaman son açık mumun KAPANIŞINA yerleşir. Girişe dokunulmazsa piyasa emridir: sonraki mumda o
//     kapanıştan işleme girilmiş olur. Giriş başka bir fiyata taşınırsa emir BEKLER (fiyatın berisinde limit,
//     ötesinde kırılım) ve sonraki mumlardan biri o fiyata değince dolar.
//  2. Emir dolana (piyasa emrinde sonraki mum açılana) kadar giriş, stop ve hedef serbestçe taşınır. Dolunca
//     giriş kilitlenir; stop ve hedef taşınmaya devam eder (başa baş, iz süren stop).
//  3. 1R işlemin açıldığı andaki stoptan (ilkStop) ölçülür ve deftere o yazılır: stopu sonradan taşımak R'yi
//     geriye dönük değiştirmez.
//  4. Aynı anda tek emir/işlem (bekleyen emir de sayılır).
//  5. Canlıda da çalışır (Tur 23, Osman'ın kararı): kutu o anki fiyata (oluşmakta olan mumun son fiyatı) yerleşir,
//     emir ve stop/hedef KAPANAN mumlarla değerlendirilir (canlıda durum.i oluşmakta olan mumdur, kapanan bir öncekidir).
//     Kapanınca Olaylar'a yazılır ama DEFTERE YAZILMAZ (canli: true): backtest istatistiklerine karışmasın. Açık kutu
//     varken parite ve replay değiştirilemez (engel), yani replay ve canlı kutuları karışmaz.
//  6. Replay'de işlem ya da emir varken zaman dilimi değişir (Tur 49). Her an yalnız bir kez değerlendirilir: yeni dilimin
//     ilk mumu bakılmış süreyi de içeriyorsa yalnız kalan parçasına bakılır (bakildi; js/hesap/ince-mum.js).
//
// Çizim nesnesi:
//   n[0] = { t: kutunun sol kenarı (emrin verildiği mumun kapanış anı), p: giriş (dolduktan sonra dolum fiyatı) }
//   n[1] = { t: sağ kenar, p: hedef }      n[2] = { t: sağ kenar, p: stop (o anki) }
//   durum      "acik" (bekleyen emir de "acik"tır: öbür dosyalar onu açık işlem gibi korur) | "kapali"
//   bekliyor   true: emir henüz dolmadı (yalnızca o zaman vardır)
//   kilit      true: işlem açıldı (emir doldu ya da piyasa emri ilk mumunu gördü); giriş artık taşınmaz
//   emir       "piyasa" | "limit" | "kirilim"
//   ilkStop    işlemin açıldığı andaki stop (1R buradan). Eski kayıtlarda yoktur: o anki stop sayılır.
//   emirFiyati emrin dolmadan önceki fiyatı; yalnızca boşlukla başka fiyattan dolduysa
//   dolumT     bekleyen emrin dolduğu mumun açılış zamanı (kutuda dolum işareti)
//   girisMumu  işleme girilen mum (deftere yazılan tarih): piyasa emrinde emrin verildiği mum, bekleyende dolum mumu
//   cikis, cikisT, neden ("stop" | "hedef" | "elle"), islemId, ayniMumda   kapanınca
//   bakildi    replay: buraya kadarki fiyatlar değerlendirildi (emir verilirken o an). Eski kayıtta yoktur.
//   zd, stratejiId, not
//   canli      true: canlı grafikte açıldı (deftere yazılmaz)

// Renkler türün varsayilanStil'inde: kar (hedef bölgesi ve çizgisi), zarar (stop bölgesi ve çizgisi), giris
// (giriş çizgisi), dolguSaydamlik (bölgelerin dolgusu). Masa değişkenleri: temaya göre (js/grafik.js temaRengi).
const POZ_VARSAYILAN_STIL = { kar: "var(--m-kazanc)", zarar: "var(--m-zarar)", giris: "var(--m-yazi2)", dolguSaydamlik: 0.16 };
// Kutu ekrandaki görünüşe göre başlar: genişliği görünen mumların beşte biri, stop mesafesi
// grafik yüksekliğinin %8'i (hedef 2R ile kutu ekranın ~dörtte biri). Sabit mum sayısı ya da ATR
// 15m'de birkaç piksellik kutu çıkarıyordu.
const BAS_GENISLIK_ORANI = 0.2, BAS_STOP_ORANI = 0.08, MIN_GENISLIK = 10;
// Giriş son kapanışa bu kadar piksel yakın bırakılırsa kapanışa oturur (mıknatıs): emir.js piyasa emrini tam
// eşitlikle tanır; birkaç piksel yüzünden yanlışlıkla bekleyen emir oluşmasın.
const POZ_MIKNATIS = 6;
// Sürükleme, fare bu kadar piksel oynamadan başlamaz: kutuyu seçmek için bölgeye tıklarken eli titreyen
// kullanıcı stopu bir piksel kaydırmış olmasın.
const POZ_OLU_BOLGE = 3;
const POZ_YAZI = `500 11px ${YAZI_TIPI}`;
const POZ_KUCUK_YAZI = `10px ${YAZI_TIPI}`;

const pozMu = (c) => c.tur === "long" || c.tur === "short";
// Açık işlem ya da bekleyen emir (ikisi de durum: "acik").
const acikPozisyon = () => cizimler().find((c) => pozMu(c) && c.durum === "acik") || null;
const yonKatsayi = (c) => (c.tur === "long" ? 1 : -1);
const pozSonKapanis = () => (durum.replay ? replaySonFiyat() : durum.mumlar[durum.i][4]); // replay: ulaşılmış andaki fiyat
const pozCanli = () => !durum.replay; // canlı grafik: son mum oluşmakta
const pozKilitli = (c) => c.durum === "kapali" || !!c.kilit;
// 1R'nin ölçüldüğü stop: işlem açıldıysa ilk stop (eski kayıtta yoksa o anki), açılmadıysa o anki stop.
const pozIlkStop = (c) => (pozKilitli(c) ? c.ilkStop ?? c.n[2].p : c.n[2].p);
const pozStopTasindi = (c) => pozKilitli(c) && pozIlkStop(c) !== c.n[2].p;

// ─── Çizim ↔ emir (js/hesap/emir.js'in düz nesnesi) ──────────────────────────
function pozEmir(c) {
  const kapali = c.durum === "kapali", bekliyor = !kapali && !!c.bekliyor, kilit = !bekliyor && pozKilitli(c);
  return {
    yon: c.tur,
    durum: kapali ? "kapali" : bekliyor ? "bekliyor" : "acik",
    tur: c.emir || "piyasa",
    giris: c.n[0].p, hedef: c.n[1].p, stop: c.n[2].p,
    kilit,
    ...(kilit ? { ilkStop: pozIlkStop(c), dolumFiyati: c.n[0].p, emirFiyati: c.emirFiyati ?? c.n[0].p } : {}),
    dolumZamani: c.girisMumu ?? null,
    ...(kapali ? { cikis: c.cikis, neden: c.neden } : {}),
  };
}
// Emrin hâlini çizime işler (kapanış alanlarını pozisyonKapat yazar).
function pozEmirYaz(c, e) {
  c.n[0].p = e.giris; c.n[1].p = e.hedef; c.n[2].p = e.stop;
  c.kilit = !!e.kilit;
  c.emir = e.tur;
  if (e.durum === "bekliyor") c.bekliyor = true; else delete c.bekliyor;
  if (e.kilit) {
    c.ilkStop = e.ilkStop;
    if (e.emirFiyati != null && e.emirFiyati !== e.giris) c.emirFiyati = e.emirFiyati;
  } else {
    delete c.ilkStop;
    delete c.emirFiyati;
  }
}
// Seviyeleri en yakın geçerli değere çeker; kilitsiz emirde türü (piyasa / bekleyen) girişe göre yeniden belirler.
const pozSinirla = (c) => pozEmirYaz(c, emirSinirla(pozEmir(c), pozSonKapanis()));

// Kutudaki işlem, ortak.js'teki hesapla()'nın biçiminde: stop = 1R'nin ölçüldüğü stop. Kapanan işlemde
// emirKaydi(pozEmir(c)) ile aynı kayıttır; deftere emirKaydi yazılır.
const pozKayit = (c, cikis = c.cikis) => ({ yon: c.tur, giris: c.n[0].p, stop: pozIlkStop(c), hedef: c.n[1].p, cikis: cikis ?? null });

// Grafikte görünen fiyat aralığı ve mum sayısı: kutunun ilk boyutu bunlardan çıkar.
function gorunenAralik() {
  const yuk = $("#grafik").clientHeight;
  const ust = mumSerisi.coordinateToPrice(0), alt = mumSerisi.coordinateToPrice(yuk * 0.78);
  const r = gorunenDizi();
  return { fiyat: ust != null && alt != null ? Math.abs(ust - alt) : null, mum: r ? r.to - r.from : 100 };
}

// Girişi son kapanışa oturtur: ekranda POZ_MIKNATIS pikselden yakınsa kapanışın kendisi döner.
function pozMiknatis(p) {
  const k = pozSonKapanis(), y1 = yHesapla(p), y2 = yHesapla(k);
  return y1 != null && y2 != null && Math.abs(y1 - y2) <= POZ_MIKNATIS ? k : p;
}

// ─── Kutunun ekrandaki yerleri ───────────────────────────────────────────────
// Giriş çizgisinin ortasındaki durum etiketi (hap): kilitlenmeden önce gövde tutamağıdır. Son çizilen yeri
// saklanır (kapanmamış her kutu için); isabet ona bakar.
const pozGovdeYeri = new Map(); // id → { x, y, w, h }
function pozGovdeKutusu(c) {
  const k = pozGovdeYeri.get(c.id);
  if (k) return k;
  const x0 = xHesapla(c.n[0].t), x1 = xHesapla(c.n[1].t), y = yHesapla(c.n[0].p);
  return [x0, x1, y].includes(null) ? null : { x: (x0 + x1) / 2 - 8, y: y - 8, w: 16, h: 16 };
}
const pozArada = (y, a, b) => y > Math.min(a, b) && y < Math.max(a, b);

// ─── Çizim türü ──────────────────────────────────────────────────────────────
// Ok simgeleri; renkleri araç düğmesinin rengi (css/replay.css: Long --m-kazanc, Short --m-zarar).
const POZ_IKON = {
  long: '<path d="M10 16V4.5M5.5 9L10 4.5 14.5 9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  short: '<path d="M10 4v11.5M5.5 11L10 15.5 14.5 11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
};

function pozisyonTuru(tur) {
  const ad = tur === "long" ? "Long" : "Short";
  return {
    ad,
    aracAdi: `${ad} pozisyon`,
    ikon: POZ_IKON[tur],
    tus: tur === "long" ? "L" : "S",
    grup: "islem",
    sira: tur === "long" ? 110 : 120,
    varsayilanStil: POZ_VARSAYILAN_STIL,
    // Çizimi araç kendisi başlatır: kutu tıklanan yere değil son kapanışa yerleşir.
    baslat: (n) => pozisyonAc(tur, n),
    // Yönlendirme ipucu Emir bölümünün durum metnine yazılır (araç seçili kaldıkça durur); uyarılar Olaylar'a.
    secilince() {
      const acik = durum.mumlar ? acikPozisyon() : null;
      if (acik) bildir(pozVarMesaji(acik), "warning");
      else emirIpucu(`${ad}: stopu koymak istediğin fiyata tıkla.`);
    },
    // Depodan okunan pozisyon: üç nokta (giriş, hedef, stop); kapanmışsa çıkışı sonlu olmalı.
    dogrula: (c) => c.n.length >= 3 && (c.durum !== "kapali" || (Number.isFinite(c.cikis) && Number.isFinite(c.cikisT))),
    // Zaman ekseninde taşınmaz: fare.js'in gövde sürüklemesi kapalı. Seviyeler isabet'in döndürdüğü yerden
    // (yer) taşınır; üçünü birlikte kaydıran "gövde" de oradan gelir (durum etiketi).
    govdeSabit: true,
    // Tutamaklar bu dosyada çizilir ve isabet'te tutulur (yere göre davranış değiştiği için).
    tutamaklar: () => [],

    ciz: pozCiz,

    // Tutulan yer: sağ kenar → genişlik; durum etiketi → üç seviye birlikte (kilitlenmeden önce); çizgiler ve
    // bölgelerin içi → o seviye (yeşil alan = hedef, kırmızı alan = stop); giriş çizgisi → giriş (kilitlenmeden
    // önce). Dönen nesnedeki "yer" surukleSonrasi'nde okunur.
    isabet(c, x, y) {
      const x0 = xHesapla(c.n[0].t), x1 = xHesapla(c.n[1].t);
      const [yG, yH, yS] = [c.n[0].p, c.n[1].p, c.n[2].p].map(yHesapla);
      if ([x0, x1, yG, yH, yS].includes(null)) return null;
      const icinde = x >= Math.min(x0, x1) - YAKINLIK && x <= Math.max(x0, x1) + YAKINLIK &&
                     y >= Math.min(yG, yH, yS) - YAKINLIK && y <= Math.max(yG, yH, yS) + YAKINLIK;
      if (!icinde) return null;
      if (c.durum !== "acik") return "govde";
      if (Math.abs(x - x1) <= YAKINLIK) return { ti: 1, pi: null };
      const serbest = !c.kilit;
      // Durum etiketi: kilitlenmeden önce gövde tutamağı (üç seviye birlikte).
      const k = pozGovdeKutusu(c);
      const etikette = !!k && x >= k.x - 2 && x <= k.x + k.w + 2 && y >= k.y - 2 && y <= k.y + k.h + 2;
      if (serbest && etikette) return { ti: null, pi: 0, yer: "govde" };
      // Çizgiler: birden çoğu yakınsa en yakını.
      const cizgi = [[yH, 1, "hedef"], [yS, 2, "stop"], ...(serbest ? [[yG, 0, "giris"]] : [])]
        .map(([yy, pi, yer]) => ({ uzak: Math.abs(y - yy), pi, yer }))
        .filter((a) => a.uzak <= YAKINLIK).sort((a, b) => a.uzak - b.uzak)[0];
      if (cizgi) return { ti: null, pi: cizgi.pi, yer: cizgi.yer };
      // Açılmış işlemde giriş çizgisi ve üstündeki durum etiketi yalnızca seçer: yoksa giriş çizgisinden
      // tutan kullanıcı, farenin çizginin bir piksel altında ya da üstünde olmasına göre stopu ya da hedefi
      // taşımış olurdu. (Çizgilerden sonra bakılır: başa başa çekilmiş stop girişin üstündedir, yine tutulur.)
      if (!serbest && (etikette || Math.abs(y - yG) <= YAKINLIK)) return "govde";
      // Bölgeler. Önce stop bölgesi: kâra taşınmış stopta o bölge hedef bölgesinin içindedir.
      if (pozArada(y, yG, yS)) return { ti: null, pi: 2, yer: "stop" };
      if (pozArada(y, yG, yH)) return { ti: null, pi: 1, yer: "hedef" };
      return "govde";
    },

    // Sürüklerken. fare.js tutulan noktanın fiyatını farenin fiyatına yazar; burada sürükleme başındaki hâlden
    // (kopya) farenin kat ettiği fiyat farkı kadar taşınır: bölgenin ortasından tutulan seviye fareye
    // zıplamaz. Sonra seviyeler emir.js'teki sınırlara çekilir.
    surukleSonrasi(c) {
      const s = cizim.surukle, sure = ZD[durum.zd];
      // Kutu en az bir mum genişliğinde; hedef ve stop noktası aynı sağ kenarı paylaşır.
      c.n[1].t = c.n[2].t = Math.max(c.n[0].t + sure, c.n[1].t);
      if (c.durum !== "acik") return;
      const pi = s?.c === c && s.tutamak && typeof s.tutamak === "object" ? s.tutamak.pi : null;
      if (pi != null && s.kopya?.length >= 3) {
        const fare = c.n[pi].p;
        for (let k = 0; k < 3; k++) c.n[k].p = s.kopya[k].p;
        if (!s.pozBasladi) {
          const ya = yHesapla(s.bas.p), yb = yHesapla(fare);
          if (ya != null && yb != null && Math.abs(yb - ya) < POZ_OLU_BOLGE) return;
          s.pozBasladi = true;
        }
        // Eski kayıtta ilkStop yok: stop taşınmadan önceki hâli 1R'nin ölçüsüdür.
        if (c.kilit && c.ilkStop == null) c.ilkStop = s.kopya[2].p;
        const yer = s.tutamak.yer || ["giris", "hedef", "stop"][pi], dp = fare - s.bas.p;
        if (yer === "govde" || yer === "giris") {
          if (!c.kilit) {
            const giris = pozMiknatis(s.kopya[0].p + dp);
            if (yer === "govde") { const d = giris - s.kopya[0].p; c.n[1].p += d; c.n[2].p += d; }
            c.n[0].p = giris;
          }
        } else {
          c.n[yer === "hedef" ? 1 : 2].p += dp;
        }
      }
      pozSinirla(c);
      emirPaneli();
    },

    // Silmek = iptal: deftere hiçbir şey yazılmaz. Bekleyen emir ve henüz açılmamış piyasa emri sormadan
    // silinir; açılmış (kilitli) işlem sürüyordur, bir kez sorulur.
    silmeOnayi: (c) => (c.durum === "acik" && c.kilit && !c.bekliyor ? "Açık işlem iptal edilsin mi? Deftere yazılmaz." : null),
    silinince(c) {
      pozGovdeYeri.delete(c.id);
      if (c.durum === "acik") {
        olayEkle({ baslik: c.bekliyor ? "Emir iptal edildi" : "İşlem iptal edildi", ayrinti: `${pozYonAdi(c)}; deftere yazılmadı` });
      }
      emirPaneli();
    },

    olcek: (c) => (c.durum === "acik" ? [c.n[1].p, c.n[2].p, c.n[0].p] : null),

    eksen(c) {
      if (c.durum !== "acik") return null;
      const stil = cizimStili(c);
      return [
        { p: c.n[1].p, renk: stil.kar },
        { p: c.n[2].p, renk: stil.zarar },
        { p: c.n[0].p, renk: stil.giris },
      ];
    },

    // Seçili çizim çubuğu (js/cizim/cubuk.js) için düz veri: adın yanındaki durum, Sil düğmesinin yazısı ve ipucu.
    cubuk(c) {
      if (c.durum === "kapali") return { ek: " · kapandı", silYazi: "Sil", silIpucu: "Grafikten siler; defterdeki kayıt kalır" };
      if (c.bekliyor) return { ek: ` · bekleyen ${c.emir === "kirilim" ? "kırılım" : "limit"} emir`, silYazi: "Emri iptal et", silIpucu: "Emri iptal eder; deftere yazılmaz", anahtar: `b|${c.emir}` };
      return { ek: c.kilit ? " · açık işlem" : " · piyasa emri", silYazi: "İptal et", silIpucu: "İptal eder; deftere yazılmaz", anahtar: c.kilit ? "a" : "p" };
    },
  };
}

// ─── Çizme ───────────────────────────────────────────────────────────────────
const POZ_YUZDE = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

// Hap biçimli etiket. yazilar: uzundan kısaya adaylar; kutuya (genislik) sığan ilki yazılır, hiçbiri sığmıyorsa
// etiket çizilmez (null). yon: "ust" (çizginin üstü) | "alt" | "orta". engeller: daha önce konmuş etiketlerin
// kutuları; çakışırsa etiket kendi yönünde öteye itilir. bos: içi zemin renginde, kenarlı (bekleyen emir).
// tutma: solunda tutma noktaları (gövde tutamağı). Döndürdüğü: etiketin kutusu { x, y, w, h }.
function pozHap(ctx, { x, y, yon, yazilar, renk, genislik, engeller = [], bos = false, tutma = false }) {
  ctx.font = POZ_YAZI;
  const h = 18, ek = tutma ? 11 : 0;
  let yazi = null, w = 0;
  for (const aday of yazilar) {
    const g = Math.ceil(ctx.measureText(aday).width) + 16 + ek;
    if (g <= genislik) { yazi = aday; w = g; break; }
  }
  if (yazi == null) return null;
  let yy = yon === "ust" ? y - h - 3 : yon === "alt" ? y + 3 : y - h / 2;
  for (let tur = 0; tur < 4; tur++) {
    for (const e of engeller) {
      if (yy < e.y + e.h + 2 && yy + h > e.y - 2) yy = yon === "ust" ? e.y - h - 2 : e.y + e.h + 2;
    }
  }
  const sol = x - w / 2, r = renkler();
  ctx.beginPath(); ctx.roundRect(sol, yy, w, h, h / 2);
  ctx.fillStyle = bos ? r.zemin : renk; ctx.fill();
  if (bos) { ctx.lineWidth = 1; ctx.strokeStyle = renk; ctx.setLineDash([]); ctx.stroke(); }
  const yaziRengi = bos ? r.anaYazi : zemineYazi(renk);
  if (tutma) {
    // Altı nokta: "buradan tut, hepsini taşı".
    ctx.fillStyle = yaziRengi; ctx.globalAlpha = 0.75;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) { ctx.beginPath(); ctx.arc(sol + 8 + a * 4, yy + h / 2 - 4 + b * 4, 1, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = yaziRengi; ctx.textBaseline = "middle"; ctx.textAlign = "center";
  ctx.fillText(yazi, x + ek / 2, yy + h / 2 + 0.5);
  ctx.textAlign = "start";
  return { x: sol, y: yy, w, h };
}

function pozYatay(ctx, xa, xb, y, renk, kesik) {
  ctx.strokeStyle = renk; ctx.lineWidth = 1; ctx.setLineDash(kesik || []);
  const yy = Math.round(y) + 0.5; // tam piksele oturan, net 1 piksellik çizgi
  ctx.beginPath(); ctx.moveTo(xa, yy); ctx.lineTo(xb, yy); ctx.stroke();
  ctx.setLineDash([]);
}

// Küçük kare tutamak: zemin renginde, renkli kenarlı.
function pozTutamak(ctx, x, y, renk) {
  ctx.fillStyle = renkler().zemin; ctx.strokeStyle = renk; ctx.lineWidth = 1.5; ctx.setLineDash([]);
  ctx.beginPath(); ctx.roundRect(Math.round(x) - 3.5, Math.round(y) - 3.5, 7, 7, 1.5); ctx.fill(); ctx.stroke();
}

function pozCiz(ctx, c, boyut, secili, stil) {
  const x0 = xHesapla(c.n[0].t), x1 = xHesapla(c.n[1].t);
  const yG = yHesapla(c.n[0].p), yH = yHesapla(c.n[1].p), yS = yHesapla(c.n[2].p);
  if ([x0, x1, yG, yH, yS].includes(null)) return;
  const w = x1 - x0, orta = x0 + w / 2;
  const kapali = c.durum === "kapali", bekliyor = !kapali && !!c.bekliyor, kilit = pozKilitli(c);
  const giris = c.n[0].p, k = yonKatsayi(c), ilkStop = pozIlkStop(c), tasindi = pozStopTasindi(c);
  const yIlk = tasindi ? yHesapla(ilkStop) : yS;
  // Bekleyen emir soluk ve kesikli: henüz işlem değil.
  const saydam = stil.dolguSaydamlik * (bekliyor ? 0.5 : 1), kesik = bekliyor ? [5, 4] : null;
  const karRenk = stil.kar, zararRenk = stil.zarar;
  const dolgu = (renk, ya, yb, s = saydam) => { ctx.fillStyle = cizimRgba(renk, s); ctx.fillRect(x0, Math.min(ya, yb), w, Math.abs(yb - ya)); };

  // Bölgeler: hedef (yeşil); stop (kırmızı). Kapanmış işlemde kırmızı bölge 1R'nin ölçüldüğü ilk stopa kadardır.
  // Stop kâr tarafına taşındıysa girişle stop arası "kilitlenen kâr"dır: koyu yeşil.
  dolgu(karRenk, yG, yH);
  const stopKarda = (c.n[2].p - giris) * k > 0;
  if (kapali) dolgu(zararRenk, yG, yIlk ?? yS);
  else if (stopKarda) dolgu(karRenk, yG, yS, Math.min(1, saydam * 1.6));
  else dolgu(zararRenk, yG, yS);

  pozYatay(ctx, x0, x1, yH, karRenk, kesik);
  if (!kapali || !tasindi) pozYatay(ctx, x0, x1, yS, zararRenk, kesik);
  pozYatay(ctx, x0, x1, yG, stil.giris, kesik);
  // Taşınmış stop: ilk stop ince kesikli çizgiyle yerinde durur (1R oradan ölçülür). Kapanmış işlemde tersine,
  // ilk stop düz, son stop kesikli.
  if (tasindi && yIlk != null) {
    if (kapali) { pozYatay(ctx, x0, x1, yIlk, zararRenk); pozYatay(ctx, x0, x1, yS, cizimRgba(zararRenk, 0.7), [2, 3]); }
    else pozYatay(ctx, x0, x1, yIlk, cizimRgba(zararRenk, 0.7), [2, 3]);
    ctx.font = POZ_KUCUK_YAZI;
    const yazi = "ilk stop · 1R buradan", kisa = "1R";
    const sigan = ctx.measureText(yazi).width + 10 <= w ? yazi : ctx.measureText(kisa).width + 10 <= w ? kisa : null;
    if (sigan && !kapali) {
      ctx.fillStyle = zararRenk; ctx.textBaseline = "alphabetic"; ctx.textAlign = "start";
      ctx.fillText(sigan, x0 + 5, yIlk + (yIlk > yG ? -4 : 11));
    }
  }

  // Bekleyen emrin dolduğu yer: giriş çizgisinde küçük halka.
  const xDolum = c.dolumT != null ? xHesapla(c.dolumT) : null;
  if (xDolum != null) {
    ctx.beginPath(); ctx.arc(xDolum, yG, 3, 0, Math.PI * 2);
    ctx.fillStyle = renkler().zemin; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = stil.giris; ctx.stroke();
  }

  // ─── Etiketler ─────────────────────────────────────────────────────────────
  const h = hesapla(pozKayit(c, giris));
  const f = fiyatYaz, yuzde = (p) => "%" + POZ_YUZDE.format(Math.abs(p - giris) / giris * 100);
  const genislik = Math.abs(w) - 6, engeller = [];
  const serbest = !kapali && !kilit, surukleniyor = cizim.surukle?.c === c;

  // Ortadaki durum etiketi (kilitlenmeden önce gövde tutamağı).
  let durumHap;
  if (kapali) {
    // Çıkış: girişten (bekleyen emirde dolum yerinden) çıkışa kesikli çizgi ve nokta.
    const xc = xHesapla(c.cikisT), yc = yHesapla(c.cikis);
    if (xc != null && yc != null) {
      ctx.setLineDash([4, 3]); ctx.strokeStyle = stil.giris; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xDolum ?? x0, yG); ctx.lineTo(xc, yc); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(xc, yc, 3.5, 0, Math.PI * 2); ctx.fillStyle = stil.giris; ctx.fill();
    }
    const net = hesapla(pozKayit(c)).net;
    const neden = c.neden === "hedef" ? "Hedef" : c.neden === "stop" ? "Stop" : "Elle";
    durumHap = pozHap(ctx, { x: orta, y: yG, yon: "orta", genislik, renk: net > 0 ? karRenk : zararRenk, yazilar: [`${neden} · net ${fmtR(net)}`, fmtR(net)] });
  } else if (bekliyor) {
    const tur = c.emir === "kirilim" ? "kırılım" : "limit";
    durumHap = pozHap(ctx, { x: orta, y: yG, yon: "orta", genislik, renk: stil.giris, bos: true, tutma: true,
      yazilar: [`Bekleyen ${tur} · ${f(giris)}`, `Bekleyen · ${f(giris)}`, "Bekliyor"] });
  } else if (!kilit) {
    durumHap = pozHap(ctx, { x: orta, y: yG, yon: "orta", genislik, renk: stil.giris, tutma: true,
      yazilar: [`Piyasa · ${f(giris)} · → ile başlat`, `Piyasa · ${f(giris)}`, "Piyasa"] });
  } else if (durum.mumlar) {
    const anlik = hesapla(pozKayit(c, pozSonKapanis())).net;
    durumHap = pozHap(ctx, { x: orta, y: yG, yon: "orta", genislik, renk: anlik > 0 ? karRenk : zararRenk, yazilar: [`Açık · net ${fmtR(anlik)}`, fmtR(anlik)] });
  }
  if (durumHap) engeller.push(durumHap);
  // Etiket sığmadıysa gövde tutamağı küçük bir daire olarak kalır.
  if (serbest && !durumHap) {
    ctx.beginPath(); ctx.arc(orta, yG, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = renkler().zemin; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = stil.giris; ctx.stroke();
  }
  if (!kapali) pozGovdeYeri.set(c.id, durumHap || { x: orta - 8, y: yG - 8, w: 16, h: 16 });
  else if (pozGovdeYeri.size) pozGovdeYeri.delete(c.id);

  const hedefHap = pozHap(ctx, { x: orta, y: yH, yon: yH <= yG ? "ust" : "alt", genislik, renk: karRenk, engeller, bos: bekliyor,
    yazilar: [`Hedef ${f(c.n[1].p)} · ${yuzde(c.n[1].p)} · ${fmtR(h.planRR)}`, `Hedef ${f(c.n[1].p)} · ${fmtR(h.planRR)}`, fmtR(h.planRR)] });
  if (hedefHap) engeller.push(hedefHap);
  // Stop: 1R'nin kendisiyse −1R; taşındıysa o stopta çıkılırsa kaç R (brüt). Kapanmış işlemde ilk stop yazılır.
  const stopP = kapali ? ilkStop : c.n[2].p, yStop = kapali ? yIlk ?? yS : yS;
  const stopR = tasindi && !kapali ? hesapla(pozKayit(c, stopP)).brut : -1;
  const stopRYazi = Math.abs(stopR) < 0.005 ? "başa baş" : stopR === -1 ? "−1R" : fmtR(stopR);
  // Etiket çizginin girişten uzak yanına konur: kâra taşınmış stopta da kendi çizgisinin yanında kalır.
  pozHap(ctx, { x: orta, y: yStop, yon: yStop >= yG ? "alt" : "ust", genislik, renk: zararRenk, engeller, bos: bekliyor,
    yazilar: [`Stop ${f(stopP)} · ${yuzde(stopP)} · ${stopRYazi}`, `Stop ${f(stopP)} · ${stopRYazi}`, stopRYazi] });

  // ─── Mıknatıs kılavuzu: giriş sürüklenirken son kapanış ────────────────────
  if (surukleniyor && serbest && ["govde", "giris"].includes(cizim.surukle.tutamak?.yer)) {
    const yK = yHesapla(pozSonKapanis()), oturdu = giris === pozSonKapanis();
    if (yK != null) {
      const vurgu = masaRengi("vurgu");
      pozYatay(ctx, 0, boyut.width, yK, oturdu ? vurgu : cizimRgba(stil.giris, 0.7), [2, 4]);
      ctx.font = POZ_KUCUK_YAZI; ctx.fillStyle = oturdu ? vurgu : stil.giris; ctx.textAlign = "end"; ctx.textBaseline = "alphabetic";
      ctx.fillText(oturdu ? "son kapanış, piyasa emri" : "son kapanış", x0 - 6, yK - 4);
      ctx.textAlign = "start";
      if (oturdu) { ctx.beginPath(); ctx.arc(x0, yK, 5.5, 0, Math.PI * 2); ctx.strokeStyle = vurgu; ctx.lineWidth = 1.5; ctx.stroke(); }
    }
  }

  // ─── Tutamaklar (seçiliyken ya da üstündeyken) ─────────────────────────────
  if (!kapali && (secili || cizim.uzerinde === c.id)) {
    ctx.globalAlpha = secili ? 1 : 0.7;
    pozTutamak(ctx, x0, yH, karRenk);
    pozTutamak(ctx, x0, yS, zararRenk);
    if (serbest) pozTutamak(ctx, x0, yG, stil.giris);
    pozTutamak(ctx, x1, yG, stil.giris);
    ctx.globalAlpha = 1;
  }
}

cizim.turEkle("long", pozisyonTuru("long"));
cizim.turEkle("short", pozisyonTuru("short"));


// ─── Açma ────────────────────────────────────────────────────────────────────
const pozVarMesaji = (c) => (c.bekliyor ? "Zaten bekleyen bir emir var. Önce onu iptal et." : "Zaten açık bir işlem var. Önce onu kapat.");
const pozYonAdi = (c) => (c.tur === "long" ? "Long" : "Short");

// Giriş son kapanış. Tıklanan fiyat girişin stop tarafındaysa stop oraya konur (long'da girişin altı,
// short'ta üstü); hedef 2R. Başka yere tıklanırsa ekrana göre başlar.
function pozisyonAc(tur, tiklanan) {
  const acik = acikPozisyon();
  if (acik) return bildir(pozVarMesaji(acik), "warning");
  if (!pozCanli() && durum.i >= durum.mumlar.length - 1) return bildir("Verinin sonundasın; işlem açılamaz.", "warning");

  const m = durum.mumlar[durum.i], sure = ZD[durum.zd];
  const giris = pozSonKapanis(), k = tur === "long" ? 1 : -1;
  const ekran = gorunenAralik();
  const varsayilanRisk = (ekran.fiyat || giris * 0.02) * BAS_STOP_ORANI;
  const tikRisk = tiklanan ? k * (giris - tiklanan.p) : 0;
  const risk = tikRisk > giris * EMIR_MIN_ORAN && tikRisk > varsayilanRisk * 0.15 ? tikRisk : varsayilanRisk;
  const t0 = pozCanli() ? m[0] + sure : replayAni(); // son mumun kapanış anı (dilim değiştiyse ulaşılmış an)
  const t1 = t0 + Math.max(MIN_GENISLIK, Math.round(ekran.mum * BAS_GENISLIK_ORANI)) * sure;
  const c = {
    id: yeniId(), tur, durum: "acik", kilit: false,
    zd: durum.zd, stratejiId: $("#strateji").value, girisMumu: t0 - sure, ...(pozCanli() ? { canli: true } : { bakildi: t0 }),
    n: [{ t: t0, p: giris }, { t: t1, p: giris + k * 2 * risk }, { t: t1, p: giris - k * risk }],
  };
  pozEmirYaz(c, emirOlustur(tur, giris, c.n[2].p, c.n[1].p, giris));
  cizimler().push(c);
  cizim.secili = c.id;
  cizimKaydet();
  aracSec("imlec");
  kutuyuGoster(c);
  const ad = tur === "long" ? "Long" : "Short";
  olayEkle({ baslik: "Emir hazır", ayrinti: `${ad}${c.canli ? " (canlı)" : ""}, giriş ${fiyatYaz(giris)}; ${c.canli ? "bu mum kapanınca dolar" : "sonraki mumda dolar"}` });
  emirIpucu(`${ad} hazır: giriş ${fiyatYaz(giris)} (${c.canli ? "canlı, deftere yazılmaz" : "son kapanış"}); girişi taşırsan emir bekler.`);
}
// Kutunun sağ kenarı ekranın dışındaysa grafiği sola kaydır: kenar ve tutamağı görünsün.
function kutuyuGoster(c) {
  const r = gorunenDizi();
  const sag = zamandanDizi(c.n[1].t) + 3;
  if (r && sag > r.to) gorunumuKur(r.from + (sag - r.to), sag); // pencere oraya yetmiyorsa taşınır
}

// ─── Her yeni mumda ──────────────────────────────────────────────────────────
// Emir yeni mumla değerlendirilir (emirDegerlendir): bekleyen emir doldu mu, açık işlem stopa ya da hedefe
// değdi mi. Belirsiz durumlarda kötü senaryo (kurallar js/hesap/emir.js'in başında). Olaylar (emir doldu, işlem
// kapandı) sağ sütundaki Olaylar listesine yazılır.
function yeniMumdaKontrol() {
  const c = acikPozisyon();
  if (!c) return;
  // Değerlendirilen mum: replay'de açılan mum; canlıda az önce KAPANAN mum (durum.i oluşmakta olan yenisi).
  const j = pozCanli() ? durum.i - 1 : durum.i;
  if (j < 0) return;
  const m = durum.mumlar[j], sure = ZD[durum.zd];
  const kapanis = m[0] + sure, bakildi = pozCanli() ? null : c.bakildi ?? null;
  // Emirden önceki mum (canlıda emrin verildiği mum: kalanına bakılmaz) ve bakılmış mum değerlendirilmez. Dilim
  // değiştiyse mumun başı bakılmış olabilir: yalnız kalan parçaları (Tur 49).
  if (bakildi == null ? m[0] < c.n[0].t : kapanis <= bakildi) return;
  const parcalar = bakildi == null || m[0] >= bakildi ? [{ mum: m, son: kapanis }] : inceParcalar(bakildi, kapanis);
  if (bakildi != null) c.bakildi = kapanis;
  if (!parcalar.length) return cizimKaydet(); // kalan sürede işlem olmamış
  const once = pozEmir(c);
  // Piyasa emri ilk mumunu görüyor: işleme bir önceki mumun kapanışında girilmişti. (Bekleyen emir sonradan
  // son kapanışa geri çekildiyse o mum, emrin ilk verildiği mum değildir.)
  const piyasaIlkMum = once.durum === "acik" && !once.kilit;
  if (piyasaIlkMum && j > 0) {
    c.girisMumu = bakildi == null || durum.mumlar[j - 1][0] + sure === bakildi ? durum.mumlar[j - 1][0] : bakildi - (ZD[c.zd] || sure);
    c.n[0].t = Math.max(c.n[0].t, bakildi ?? c.girisMumu + sure);
  }
  const s = { emir: once, olaylar: [] };
  for (const p of parcalar) {
    const d = emirDegerlendir(s.emir, p.mum);
    s.emir = d.emir;
    s.olaylar.push(...d.olaylar.map((o) => ({ ...o, acilis: p.mum[0], son: p.son })));
  }
  pozEmirYaz(c, s.emir);
  if (piyasaIlkMum && c.kilit) olayEkle({ baslik: "Emir doldu", ayrinti: `${pozYonAdi(c)}, giriş ${fiyatYaz(c.n[0].p)} (piyasa emri)` });
  for (const o of s.olaylar) {
    if (o.tip === "dolum") {
      c.girisMumu = c.dolumT = o.acilis;
      olayEkle({ baslik: "Emir doldu", ayrinti: `${pozYonAdi(c)}, giriş ${fiyatYaz(o.fiyat)}${o.bosluk ? " (boşlukla, açılıştan)" : ""}` });
    } else if (o.tip === "kapanis") {
      return pozisyonKapat(c, s.emir, o.son);
    }
  }
  // Fiyat kutunun sağ kenarına yaklaştıysa kutuyu uzat
  if (c.n[1].t < m[0] + 3 * sure) c.n[1].t = c.n[2].t = m[0] + 10 * sure;
  cizimKaydet();
  emirPaneli();
}
olay.dinle("mum", yeniMumdaKontrol, "pozisyon");
// Canlıda son mum yerinde değişir (~2 sn): açık işlemin anlık neti ve "Şimdi kapat" fiyatı güncel kalsın.
olay.dinle("sonMum", () => { if (durum.mumlar && acikPozisyon()) emirPaneli(); }, "pozisyon");

// ─── Kapatma ve deftere yazma ────────────────────────────────────────────────
// emir: kapanmış emir (emirDegerlendir ya da emirElleKapat'ın döndürdüğü). Deftere emirKaydi(emir) yazılır:
// giris = dolum fiyatı, stop = ilkStop. Ayrıca (Defter doğrudan kullanır; js/defter/hesap.js): neden ("stop" |
// "hedef" | "elle"), girisT (giriş mumunun açılışı, saniye), cikisT (çıkış mumunun kapanışı, saniye).
const POZ_NEDEN_YERI = { stop: "stopta", hedef: "hedefte", elle: "elle" };
function pozisyonKapat(c, emir, cikisT) {
  const neden = emir.neden;
  c.durum = "kapali";
  c.kilit = true;
  c.kilitli = true;
  delete c.bekliyor;
  c.cikis = emir.cikis;
  c.cikisT = cikisT;
  c.neden = neden;
  if (emir.ayniMumda) c.ayniMumda = true;
  c.n[1].t = c.n[2].t = Math.max(c.n[1].t, cikisT);

  const korSeansi = typeof korAcik === "function" && korAcik(); // js/kor.js
  const islem = {
    id: yeniId(), olusturma: Date.now(),
    stratejiId: c.stratejiId, parite: durum.parite, zd: c.zd,
    tarih: new Date(c.girisMumu * 1000).toISOString().slice(0, 10),
    ...emirKaydi(emir),
    neden, girisT: c.girisMumu, cikisT,
    ...(korSeansi ? { kor: true } : {}),
    link: "",
    not: [
      `Replay · ${neden === "hedef" ? "hedef" : neden === "stop" ? "stop" : "elle kapatıldı"}`,
      korSeansi ? "kör seans" : "",
      emir.tur === "limit" ? "limit emir" : emir.tur === "kirilim" ? "kırılım emri" : "",
      emir.ayniMumda ? "dolduğu mumda" : "",
      emir.stopTasindi ? "stop taşındı" : "",
      (c.not || "").trim(),
    ].filter(Boolean).join(" · "),
  };
  // Canlı işlem deftere ve replay oturumuna girmez (kural 5); yalnız Olaylar'a yazılır.
  const yazildi = c.canli ? false : pozDeftereYaz(islem, c);
  c.islemId = yazildi ? islem.id : null;
  cizimKaydet();
  if (!c.canli) oturumaEkle(islem); // sağ sütundaki Oturum (js/replay.js)

  const { net, brut } = hesapla(islem);
  olayEkle({
    baslik: c.canli ? "Canlı işlem kapandı" : "İşlem kapandı", uzun: true, isaret: net > 0.004 ? "arti" : net < -0.004 ? "eksi" : "",
    ayrinti: `${pozYonAdi(c)}, ${POZ_NEDEN_YERI[neden] || neden}; net ${fmtR(net)} (brüt ${fmtR(brut)})` +
      (c.canli ? "; deftere yazılmadı (canlı)" : yazildi ? "; deftere yazıldı" : "; deftere yazılamadı, bekliyor"),
  });
  emirPaneli();
  yenidenCiz();
}

// ─── Defter deposu okunamıyorsa ──────────────────────────────────────────────
// Defter sayfasıyla aynı doğrulama (js/defter/veri.js dfDepoOku): depodaki defter JSON olarak okunamıyorsa
// replay üstüne YAZMAZ (eskiden boş bir defterle üstüne yazıp bütün işlemleri siliyordu). Kapanan işlem kaybolmaz:
// bu sayfanın belleğinde bekler (pozBekleyenler), Olaylar'da açık bir hata ve "Yeniden dene" çıkar. Defter
// onarılınca (başka sekmede Defter sayfası: yedekten içe aktar) depo olayıyla kendiliğinden, ya da düğmeyle yazılır.
// Tek tek okunamayan kayıtlar ve tanımadığımız alanlar ham nesnede yerinde kalır, aynen geri yazılır.
const pozBekleyenler = []; // [{ islem, cizimId }]
function pozBozukBildir() {
  olayEkle({
    baslik: "Deftere yazılamadı", tur: "hata", uzun: true,
    ayrinti: `Defter deposu okunamıyor (bozuk kayıt); üstüne yazılmadı. ${pozBekleyenler.length} işlem bu sayfada bekliyor: ` +
      "sayfayı kapatmadan Defter sayfasını aç, yedekten onar (İçe aktar), sonra Yeniden dene.",
    dugme: { yazi: "Yeniden dene", tikla: () => pozBekleyenleriYaz(true) },
  });
  seritMesaji("Defter deposu okunamıyor: işlem deftere yazılmadı, bu sayfada bekliyor (Olaylar).", "error");
}
function pozDeftereYaz(islem, c) {
  const d = dfDepoOku();
  if (d.durum === "bozuk") {
    pozBekleyenler.push({ islem, cizimId: c?.id ?? null });
    pozBozukBildir();
    return false;
  }
  if (pozBekleyenler.length) return pozBekleyenler.push({ islem, cizimId: c?.id ?? null }) && pozBekleyenleriYaz();
  d.ham.islemler.push(islem);
  return depoYaz(d.ham); // depo dolu ya da kapalıysa depoYaz bildirir
}
// Bekleyen işlemleri deftere yazmayı dener. Yazılırsa kapanmış pozisyon çizimleri işlem kimliğine bağlanır.
function pozBekleyenleriYaz(elle = false) {
  if (!pozBekleyenler.length) return true;
  const d = dfDepoOku();
  if (d.durum === "bozuk") { if (elle) pozBozukBildir(); return false; }
  d.ham.islemler.push(...pozBekleyenler.map((b) => b.islem));
  if (!depoYaz(d.ham)) return false;
  const kimlik = new Map(pozBekleyenler.map((b) => [b.cizimId, b.islem.id]));
  for (const liste of Object.values(cizim.depo)) {
    if (!Array.isArray(liste)) continue;
    for (const x of liste) if (x && kimlik.has(x.id) && pozMu(x) && x.durum === "kapali") x.islemId = kimlik.get(x.id);
  }
  cizimKaydet();
  const n = pozBekleyenler.length;
  pozBekleyenler.length = 0;
  olayEkle({ baslik: "Deftere yazıldı", ayrinti: `Bekleyen ${n} işlem deftere eklendi` });
  return true;
}

// "Şimdi kapat": açık işlemi son kapanıştan kapatır. Bekleyen emirde düğme "Emri iptal et"tir: emir silinir,
// deftere yazılmaz.
function pozElleKapat() {
  const c = acikPozisyon();
  if (!c) return;
  durdur();
  if (c.bekliyor) return cizimSil(c);
  const m = durum.mumlar[durum.i];
  const son = pozCanli() ? m[0] + ZD[durum.zd] : replayAni();
  if (!c.kilit) c.girisMumu = son - ZD[durum.zd]; // ilk mumunu görmeden kapatılan piyasa emri: giriş bu mumun kapanışı
  const s = emirElleKapat(pozEmir(c), pozSonKapanis(), m[0]);
  pozEmirYaz(c, s.emir);
  pozisyonKapat(c, s.emir, son);
}

// ─── Strateji (Emir bölümünde) ───────────────────────────────────────────────
// Liste defterden gelir (aynı doğrulamayla: bozuk depoda yalnızca "Stratejisiz"). Arşivlenmiş stratejiler (arsiv:
// true) listede yoktur; açık işlemin stratejisi arşivdeyse o yine görünür ("arşivde" ekiyle). Seçim ayar.stratejiId'de
// hatırlanır; açık işlem varken seçici kilitlidir ve o işlemin stratejisini gösterir.
function stratejileriDoldur() {
  const s = dfDepoOku().ham.stratejiler.filter((x) => x && x.id != null && typeof x.ad === "string");
  const secim = $("#strateji");
  const c = durum.mumlar ? acikPozisyon() : null;
  // Açık işlem varsa onun stratejisi; yoksa kullanıcının seçimi (ayar), o da yoksa seçicideki.
  const onceki = c ? c.stratejiId || "" : ayar.stratejiId ?? secim.value;
  const gorunen = s.filter((x) => !x.arsiv || (c && String(x.id) === String(c.stratejiId)));
  // Strateji isteğe bağlı: seçilmezse işlem defterde "stratejisiz" olarak durur.
  secim.innerHTML = `<option value="">Stratejisiz</option>` +
    gorunen.map((x) => `<option value="${kacis(x.id)}">Strateji: ${kacis(x.ad)}${x.kart ? ` (${kacis(x.kart)})` : ""}${x.arsiv ? " (arşivde)" : ""}</option>`).join("");
  secim.value = gorunen.some((x) => String(x.id) === String(onceki)) ? String(onceki) : "";
  secim.title = secim.selectedOptions[0]?.textContent || "Strateji";
}

// ─── Emir bölümü (sağ sütun) ─────────────────────────────────────────────────
// Yerleşim taslaktaki gibi: başlık ve durum rozeti; Long/Short; strateji; durum metni (yönlendirme ipucu da
// burada çıkar); giriş/stop/hedef/R:R kutuları; 1R, planlanan, maliyet; net; not; Şimdi kapat / Emri iptal et.
// Durumlar (#emir data-durum): kapali (replay kapalı) | bos (emir yok) | hazir (piyasa emri) | bekliyor | acik.
// İskelet bir kez kurulur; yazılar, sınıflar ve öznitelikler yalnızca değişince yerinde güncellenir (oynatma
// sürerken not yazılırken odak kaybolmasın; her mumda DOM'u gereksiz değiştirmesin). Stil css/pozisyon.css.
const emirEl = $("#emir");
emirEl.innerHTML = `
  <div class="bolum-bas">
    <h2 id="emir-bas">Emir</h2>
    <span class="rozet sag-uc" data-deger="durum"></span>
  </div>
  <div class="yon" role="group" aria-label="Yön">
    <button type="button" data-yon="long" aria-pressed="false" data-ipucu="Long pozisyon" data-tus="L">Long</button>
    <button type="button" data-yon="short" aria-pressed="false" data-ipucu="Short pozisyon" data-tus="S">Short</button>
  </div>
  <select id="strateji" class="secim" aria-label="Strateji"></select>
  <p class="emir-ipucu" data-deger="aciklama"></p>
  <p class="emir-uyari" data-deger="uyari" hidden>Maliyet 1R'nin yarısını aşıyor: stop fiyata göre çok dar.</p>
  <button type="button" id="emir-baslat" class="d dolu emir-baslat" data-ipucu="Başlangıç seç" data-tus="R">
    <svg viewBox="0 0 20 20"><path d="M4.5 4v12" stroke="currentColor" stroke-width="1.7"/><path d="M16 4.5v11L7.5 10z" fill="currentColor"/></svg>
    Başlangıç seç
  </button>
  <div class="dolu-icerik">
    <div class="alanlar">
      ${[["giris", "Giriş"], ["stop", "Stop"], ["hedef", "Hedef"], ["rr", "R:R"]].map(([a, ad]) =>
        `<label class="alan" data-kutu="${a}"><span>${ad}</span><input data-seviye="${a}" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="${ad}"></label>`).join("")}
    </div>
    <div class="olcu">
      <div><small>1R</small><b data-deger="risk"></b></div>
      <div><small>Planlanan</small><b data-deger="plan"></b></div>
      <div><small>Maliyet (${MALIYET_ETIKETI})</small><b data-deger="maliyet"></b></div>
    </div>
    <div class="net"><span data-deger="net-ad"></span><span data-deger="net"></span></div>
    <div class="net-ek" data-satir="stopta" hidden><span>Stopta çıkış</span><span data-deger="stopta"></span></div>
    <input id="islem-not" class="not" type="text" placeholder="Not (isteğe bağlı)" aria-label="İşlem notu" autocomplete="off">
    <button type="button" data-kart="kapat" data-deger="kapat" class="emir-dugme"></button>
  </div>`;

const EMIR_ROZET = { kapali: "Kapalı", bos: "Emir yok", hazir: "Hazır", bekliyor: "Bekliyor", acik: "Açık" };
const EMIR_METIN = {
  kapali: "Önce replay'i başlat.",
  // Boşta açıklama yok (Osman: sade). Yönlendirme, araç seçilince kısa ipucu olarak çıkar.
  bos: "",
  canli: "",
  // Hazır ve açık işlemde durum rozeti ve kutular yeter (taslaktaki gibi): metin yalnızca yönlendirme ipucunda çıkar.
  // Yer, 768 piksel yükseklikte Olaylar'a kalsın.
  hazir: "",
  acik: "",
};
const emirBul = (ad) => emirEl.querySelector(`[data-deger="${ad}"]`);
// Metni ve renk işaretini (data-isaret: "arti" | "eksi" | "") yalnızca değişince yazar.
function emirYaz(ad, metin, isaret) {
  const el = emirBul(ad);
  if (!el) return;
  if (el.textContent !== metin) el.textContent = metin;
  if (isaret !== undefined && (el.dataset.isaret || "") !== isaret) el.dataset.isaret = isaret;
}
const emirIsaret = (r) => (r > 0.004 ? "arti" : r < -0.004 ? "eksi" : "");
const emirOzellik = (el, ad, deger) => { if (el.getAttribute(ad) !== deger) el.setAttribute(ad, deger); };

// Yönlendirme ipucu: durum metninin yerine geçer; durum ya da seçili araç değişince (imza) kalkar. Sağ sütun
// kapalıysa şeritte de kısaca görünür.
const emirIpucuDurumu = { metin: "", imza: null };
function emirImza() {
  const c = durum.mumlar ? acikPozisyon() : null;
  return `${durum.replay}|${cizim.arac}|${c?.id || ""}|${c ? (c.bekliyor ? "b" : c.kilit ? "a" : "h") : ""}`;
}
function emirIpucu(metin) {
  emirIpucuDurumu.metin = metin;
  emirIpucuDurumu.imza = emirImza();
  if ($("#masa")?.classList.contains("sag-kapali")) seritMesaji(metin, "info", 6000);
  emirPaneli();
}

let emirSonCizim = null;  // kutulara son yazılan pozisyonun kimliği (not kutusu yalnızca işlem değişince yazılır)
let emirCipMetni = null;
// kutulariYaz: sayı kutularını odaktaki kutu dahil yeniden yaz (bir değer uygulandıktan sonra).
function emirPaneli(kutulariYaz = false) {
  const c = durum.mumlar ? acikPozisyon() : null;
  const hal = !c ? "bos" : c.bekliyor ? "bekliyor" : c.kilit ? "acik" : "hazir";
  if (emirEl.dataset.durum !== hal) emirEl.dataset.durum = hal;
  emirYaz("durum", EMIR_ROZET[hal]);
  const rozet = emirBul("durum");
  if ((rozet.dataset.tur || "") !== hal) rozet.dataset.tur = hal;

  const sec = $("#strateji");
  if (sec.disabled !== !!c) {
    sec.disabled = !!c;
    stratejileriDoldur(); // açık işlemin (belki arşivdeki) stratejisi görünsün; kapanınca seçim geri gelsin
  }
  emirYonYaz(c);

  // Durum metni: yönlendirme ipucu (geçerliyse) ya da durumun açıklaması.
  if (emirIpucuDurumu.metin && emirIpucuDurumu.imza !== emirImza()) emirIpucuDurumu.metin = "";
  const giris = c ? c.n[0].p : null;
  const aciklama = emirIpucuDurumu.metin || (hal === "bekliyor"
    ? (c.emir === "kirilim" ? `Kırılım emri: fiyat ${fiyatYaz(giris)} seviyesini geçince açılır.` : `Limit emir: fiyat ${fiyatYaz(giris)} seviyesine gelince açılır.`)
    : hal === "bos" && pozCanli() ? EMIR_METIN.canli : EMIR_METIN[hal]);
  emirYaz("aciklama", aciklama);
  const ipucuEl = emirBul("aciklama");
  if (emirIpucuDurumu.metin) { if (ipucuEl.dataset.bildirim !== aciklama) ipucuEl.dataset.bildirim = aciklama; }
  else if (ipucuEl.dataset.bildirim != null) delete ipucuEl.dataset.bildirim;

  emirCipYaz(c);
  if (!c) {
    if (emirSonCizim) { emirSonCizim = null; $("#islem-not").value = ""; }
    const u = emirBul("uyari");
    if (!u.hidden) u.hidden = true;
    return;
  }
  if (emirSonCizim !== c.id) { emirSonCizim = c.id; $("#islem-not").value = c.not || ""; kutulariYaz = true; }

  const kapanis = pozSonKapanis();
  const h = hesapla(pozKayit(c, kapanis));
  const gizle = (el, gizli) => { if (el && el.hidden !== gizli) el.hidden = gizli; };
  emirYaz("risk", fiyatYaz(h.risk));
  emirYaz("plan", fmtR(h.planRR), "arti");
  emirYaz("maliyet", fmtR(-h.maliyet), "eksi");
  // Açık işlemde anlık net (son kapanıştan çıkılsa); emir dolmadan hedefte net (hedefte çıkılsa).
  if (hal === "acik") { emirYaz("net-ad", "Anlık net"); emirYaz("net", fmtR(h.net), emirIsaret(h.net)); }
  else { const hn = h.planRR - h.maliyet; emirYaz("net-ad", "Hedefte net"); emirYaz("net", fmtR(hn), emirIsaret(hn)); }
  emirYaz("kapat", c.bekliyor ? "Emri iptal et" : `Şimdi kapat (${fiyatYaz(kapanis)})`);
  const kapatEl = emirBul("kapat");
  emirOzellik(kapatEl, "title", c.bekliyor ? "Emri siler; deftere yazılmaz" : "Son kapanıştan elle kapatır");
  // Stop taşındıysa: o stopta çıkılırsa net kaç R.
  const tasindi = pozStopTasindi(c);
  gizle(emirEl.querySelector('[data-satir="stopta"]'), !tasindi);
  if (tasindi) { const r = hesapla(pozKayit(c, c.n[2].p)).net; emirYaz("stopta", fmtR(r), emirIsaret(r)); }
  gizle(emirBul("uyari"), !(h.maliyet > 0.5));

  // Sayı kutuları. Yazılmakta olan kutunun değerine dokunulmaz; yoksa her mumda yazılan silinirdi.
  const deger = { giris: fiyatYaz(giris), stop: fiyatYaz(c.n[2].p), hedef: fiyatYaz(c.n[1].p), rr: R_BICIMI.format(h.planRR) };
  emirEl.querySelectorAll("[data-seviye]").forEach((el) => {
    const alan = el.dataset.seviye;
    if ((kutulariYaz || el !== document.activeElement) && el.value !== deger[alan]) el.value = deger[alan];
    // Açılmış işlemde giriş taşınmaz.
    if (alan === "giris" && el.disabled !== !!c.kilit) el.disabled = !!c.kilit;
  });
}

// Long/Short düğmeleri: işlem varken onun yönü, yokken seçili araç basılı görünür. Replay kapalıyken ya da işlem
// varken pasif. Sol sütundaki Long/Short araçları da aynı durumda soluk (tıklanınca nedenini söyler).
function emirYonYaz(c = durum.mumlar ? acikPozisyon() : null) {
  const kapali = !!c;
  for (const b of emirEl.querySelectorAll("[data-yon]")) {
    emirOzellik(b, "aria-pressed", String(c ? c.tur === b.dataset.yon : cizim.arac === b.dataset.yon));
    if (b.disabled !== kapali) b.disabled = kapali;
  }
  for (const b of document.querySelectorAll('#araclar [data-arac="long"], #araclar [data-arac="short"]')) {
    emirOzellik(b, "aria-disabled", String(kapali));
  }
}

// Sağ sütun kapalıyken açık işlemin ya da emrin kısa özeti alt şeritte (css: yalnızca .sag-kapali iken görünür).
function emirCipYaz(c) {
  const cip = $("#ozet-cip");
  if (!cip) return;
  let metin = "";
  if (c) {
    const yon = `<span class="yon-y ${c.tur === "long" ? "arti" : "eksi"}">${pozYonAdi(c)}</span>`;
    if (c.bekliyor) metin = `${yon} bekliyor <b>${fiyatYaz(c.n[0].p)}</b>`;
    else if (!c.kilit) metin = `${yon} hazır`;
    else { const n = hesapla(pozKayit(c, pozSonKapanis())).net; metin = `${yon} açık <b class="${emirIsaret(n)}">${fmtR(n)}</b>`; }
  }
  if (metin === emirCipMetni) return;
  emirCipMetni = metin;
  cip.innerHTML = metin;
  cip.hidden = !metin;
}

dinle("#islem-not", "input", (e) => {
  const c = acikPozisyon();
  if (c) { c.not = e.target.value; cizimKaydet(); }
}, "pozisyon");
// Giriş / Stop / Hedef / R:R kutularına yazılan değer: Enter'a basınca ya da kutudan çıkınca uygulanır.
dinle(emirEl, "change", (e) => {
  const alan = e.target.dataset?.seviye;
  const c = acikPozisyon();
  if (!alan || !c) return;
  const v = sayiOku(e.target.value);
  if (!isFinite(v) || v <= 0 || (alan === "giris" && c.kilit)) return emirPaneli(true);
  // Eski kayıtta ilkStop yok: stop değişmeden önceki hâli 1R'nin ölçüsüdür.
  if (c.kilit && c.ilkStop == null) c.ilkStop = c.n[2].p;
  const g = c.n[0].p, k = yonKatsayi(c);
  // Stop değişince hedef fiyatı yerinde kalır (R:R değişir); R:R yazılınca hedef ona göre taşınır.
  if (alan === "giris") {
    // Yazılan fiyat ekranda son kapanışla aynı görünüyorsa kapanışın kendisidir (piyasa emri).
    const kapanis = pozSonKapanis();
    c.n[0].p = fiyatYaz(v) === fiyatYaz(kapanis) ? kapanis : v;
  } else if (alan === "stop") c.n[2].p = v;
  else if (alan === "hedef") c.n[1].p = v;
  else c.n[1].p = g + k * v * Math.abs(g - pozIlkStop(c));
  pozSinirla(c);
  cizimKaydet();
  emirPaneli(true);
  yenidenCiz();
}, "pozisyon");
dinle(emirEl, "keydown", (e) => {
  if (e.key === "Enter" && e.target.dataset?.seviye) e.target.blur();
}, "pozisyon");
dinle(emirEl, "click", (e) => {
  if (e.target.closest('[data-kart="kapat"]')) return pozElleKapat();
  const yon = e.target.closest("[data-yon]")?.dataset.yon;
  // Long/Short: soldaki araç düğmesine basılmış gibi (aynı ipucu, aynı uyarılar).
  if (yon) return $(`#araclar [data-arac="${yon}"]`)?.click();
  if (e.target.closest("#emir-baslat")) return replayDugmesi();
}, "pozisyon");
dinle("#strateji", "change", (e) => {
  ayar.stratejiId = e.target.value;
  ayarKaydet();
  e.target.title = e.target.selectedOptions[0]?.textContent || "Strateji";
}, "pozisyon");
// Defter sayfasında strateji eklenince (ya da arşivlenince) buradaki liste de yenilenir; defter onarıldıysa
// bekleyen işlemler yazılır.
dinle(window, "storage", (e) => {
  if (e.key !== DEPO_ANAHTARI) return;
  stratejileriDoldur();
  pozBekleyenleriYaz();
}, "pozisyon");

// Emir ya da açık işlem varken parite ve başlangıç değişmez. Zaman dilimi replay'de değişir (kural 6), canlıda değişmez:
// orada emir yalnız açık dilimin kapanan mumlarıyla değerlendirilir.
engeller.push((is) => {
  const c = durum.mumlar ? acikPozisyon() : null;
  if (!c) return null;
  if (is === "zd" && durum.replay) {
    if (c.bakildi == null) c.bakildi = replayAni(); // eski kayıt: bu ana kadar kendi diliminde değerlendirildi
    return null;
  }
  const ne = durum.replay ? "parite ya da replay başlangıcı" : "parite, zaman dilimi ya da replay başlangıcı";
  return c.bekliyor
    ? `Bekleyen emir varken ${ne} değiştirilemez. Önce emri iptal et.`
    : `Açık işlem varken ${ne} değiştirilemez. Önce işlemi kapat ya da iptal et.`;
});

olay.dinle("kurulum", () => { pozGovdeYeri.clear(); emirPaneli(); }, "pozisyon");
// Araç seçimi ve çizimler değişti: Long/Short düğmelerinin basılı hâli (ucuz: yalnızca öznitelikler, değişince).
// Fare gezerken her karede gelir: yalnızca seçili araç değiştiyse ya da bir ipucu duruyorsa iş yapılır.
let emirSonArac = null;
olay.dinle("cizim", () => {
  if (emirIpucuDurumu.metin && emirIpucuDurumu.imza !== emirImza()) return emirPaneli();
  if (cizim.arac === emirSonArac) return;
  emirSonArac = cizim.arac;
  emirYonYaz();
}, "pozisyon");
// Araç sütunu yeniden üretilince (sonra yüklenen bir araç kaydoldu) Long/Short'un soluk hâli yeniden yazılır.
olay.dinle("turler", () => emirYonYaz(), "pozisyon");
stratejileriDoldur();
emirPaneli(); // veri bu dosyadan önce hazır olduysa ilk kurulum kaçmış olabilir

modulHazir("pozisyon");
