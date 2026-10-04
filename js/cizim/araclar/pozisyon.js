"use strict";

// Long/Short pozisyon aracı (iki tür: long, short), açık işlem kartı ve üst çubuktaki strateji seçimi.
// Long/Short pozisyon kutusu = backtest işlemi. TradingView'deki pozisyon aracının görünümü,
// ama burada kutu gerçek bir işlem açar, stop ya da hedefe değince kapanır ve deftere yazılır.
//
// Üç kural, üçü de sonucu görmeden karar vermek için:
//  1. Kutu her zaman son açık mumun KAPANIŞINA yerleşir; giriş o fiyattır. Geçmişe kutu koymak
//     sonucu görerek işlem açmak olurdu.
//  2. Stop ve hedef, sonraki mum açılana kadar sürüklenebilir; o anda kilitlenir. 1R ilk stoptan
//     ölçülür; stopu sonradan kaydırmak R'yi geriye dönük değiştirirdi.
//  3. Aynı anda tek işlem açık olabilir.
//
// Çizim nesnesi: n[0] = {t: giriş anı, p: giriş}, n[1] = {t: sağ kenar, p: hedef}, n[2] = {t: sağ kenar, p: stop}

// Renkler türün varsayilanStil'inde: kar (hedef bölgesi ve çizgisi), zarar (stop bölgesi ve çizgisi), giris
// (giriş çizgisi), dolguSaydamlik (bölgelerin dolgusu). Çizerken stilden şu biçime çevrilir.
const POZ_VARSAYILAN_STIL = { kar: "#089981", zarar: "#f23645", giris: "#787b86", dolguSaydamlik: 0.18 };
const pozRenkleri = (stil) => ({
  kar: cizimRgba(stil.kar, stil.dolguSaydamlik), karCizgi: stil.kar,
  zarar: cizimRgba(stil.zarar, stil.dolguSaydamlik), zararCizgi: stil.zarar,
  giris: stil.giris,
});
// Kutu ekrandaki görünüşe göre başlar: genişliği görünen mumların beşte biri, stop mesafesi
// grafik yüksekliğinin %8'i (hedef 2R ile kutu ekranın ~dörtte biri). Sabit mum sayısı ya da ATR
// 15m'de birkaç piksellik kutu çıkarıyordu.
const BAS_GENISLIK_ORANI = 0.2, BAS_STOP_ORANI = 0.08, MIN_GENISLIK = 10;

const acikPozisyon = () => cizimler().find((c) => (c.tur === "long" || c.tur === "short") && c.durum === "acik") || null;
const yonKatsayi = (c) => (c.tur === "long" ? 1 : -1);

// Stop ve hedef girişin doğru tarafında ve ondan en az %0,05 uzakta kalır; yoksa 1R sıfıra
// yaklaşır ve R sonsuza gider.
function sinirla(c) {
  const g = c.n[0].p, k = yonKatsayi(c), min = g * 0.0005;
  if ((c.n[1].p - g) * k < min) c.n[1].p = g + k * min;
  if ((g - c.n[2].p) * k < min) c.n[2].p = g - k * min;
}

// Grafikte görünen fiyat aralığı ve mum sayısı: kutunun ilk boyutu bunlardan çıkar.
function gorunenAralik() {
  const yuk = $("#grafik").clientHeight;
  const ust = mumSerisi.coordinateToPrice(0), alt = mumSerisi.coordinateToPrice(yuk * 0.78);
  const r = gorunenDizi();
  return { fiyat: ust != null && alt != null ? Math.abs(ust - alt) : null, mum: r ? r.to - r.from : 100 };
}

// Kutudaki işlemi ortak.js'teki hesapla() ile aynı biçime çevirir.
const islemBicimi = (c, cikis) => ({ yon: c.tur, giris: c.n[0].p, hedef: c.n[1].p, stop: c.n[2].p, cikis });

// ─── Çizim türü ──────────────────────────────────────────────────────────────
const POZ_IKON = {
  long: '<path d="M3 10h14" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="3" width="14" height="7" fill="#089981" opacity=".55"/><rect x="3" y="10" width="14" height="5" fill="#f23645" opacity=".55"/>',
  short: '<path d="M3 10h14" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="10" width="14" height="7" fill="#089981" opacity=".55"/><rect x="3" y="5" width="14" height="5" fill="#f23645" opacity=".55"/>',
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
    // Eski boş paneldeki ipucu: Long ya da Short aracı seçilince kısa bir bildirim.
    secilince() {
      if (!durum.replay) bildir("İşlem yalnızca replay'de açılır: önce Replay'e bas ve başlangıç mumunu seç.", "warning");
      else if (acikPozisyon()) bildir("Zaten açık bir işlem var. Önce onu kapat.", "warning");
      else bildir(`${ad}: grafikte stopu koymak istediğin fiyata tıkla. Giriş son kapanış, hedef 2R; sonraki mumda kilitlenir.`, "info");
    },
    // Depodan okunan pozisyon: üç nokta (giriş, hedef, stop); kapanmışsa çıkışı sonlu olmalı.
    dogrula: (c) => c.n.length >= 3 && (c.durum !== "kapali" || (Number.isFinite(c.cikis) && Number.isFinite(c.cikisT))),
    govdeSabit: true, // gövdeden sürüklenmez: giriş fiyatı değişmemeli
    // Hedef ve stop tutamakları sol uçta (TradingView'deki yer), genişlik tutamağı giriş çizgisinin
    // sağ ucunda. Kilitlendikten sonra yalnızca genişlik değişir; o da sonucu etkilemez, görünüştür.
    tutamaklar: (c) => c.durum !== "acik" ? [] : [
      ...(c.kilit ? [] : [
        { ti: null, pi: 1, t: c.n[0].t, p: c.n[1].p },
        { ti: null, pi: 2, t: c.n[0].t, p: c.n[2].p },
      ]),
      { ti: 1, pi: null, t: c.n[1].t, p: c.n[0].p },
    ],

    ciz(ctx, c, boyut, secili, stil) {
      const POZ_RENK = pozRenkleri(stil);
      const x0 = xHesapla(c.n[0].t), x1 = xHesapla(c.n[1].t);
      const yG = yHesapla(c.n[0].p), yH = yHesapla(c.n[1].p), yS = yHesapla(c.n[2].p);
      if ([x0, x1, yG, yH, yS].includes(null)) return;
      const w = x1 - x0;

      ctx.fillStyle = POZ_RENK.kar;   ctx.fillRect(x0, Math.min(yG, yH), w, Math.abs(yH - yG));
      ctx.fillStyle = POZ_RENK.zarar; ctx.fillRect(x0, Math.min(yG, yS), w, Math.abs(yS - yG));
      ctx.lineWidth = 1;
      ctx.strokeStyle = POZ_RENK.karCizgi;   ctx.beginPath(); ctx.moveTo(x0, yH); ctx.lineTo(x1, yH); ctx.stroke();
      ctx.strokeStyle = POZ_RENK.zararCizgi; ctx.beginPath(); ctx.moveTo(x0, yS); ctx.lineTo(x1, yS); ctx.stroke();
      ctx.strokeStyle = POZ_RENK.giris;      ctx.beginPath(); ctx.moveTo(x0, yG); ctx.lineTo(x1, yG); ctx.stroke();

      const h = hesapla(islemBicimi(c, c.n[0].p));
      const yuzde = (p) => "%" + (Math.abs(p - c.n[0].p) / c.n[0].p * 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
      pozEtiket(ctx, x0 + w / 2, yH, `Hedef ${fiyatYaz(c.n[1].p)} · ${yuzde(c.n[1].p)} · ${fmtR(h.planRR)}`, POZ_RENK.karCizgi, yH < yG ? "ust" : "alt");
      pozEtiket(ctx, x0 + w / 2, yS, `Stop ${fiyatYaz(c.n[2].p)} · ${yuzde(c.n[2].p)} · −1R`, POZ_RENK.zararCizgi, yS < yG ? "ust" : "alt");

      if (c.durum === "kapali") {
        // Girişten çıkışa kesikli çizgi ve sonuç etiketi
        const xc = xHesapla(c.cikisT), yc = yHesapla(c.cikis);
        if (xc != null && yc != null) {
          ctx.setLineDash([4, 3]); ctx.strokeStyle = POZ_RENK.giris;
          ctx.beginPath(); ctx.moveTo(x0, yG); ctx.lineTo(xc, yc); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(xc, yc, 3.5, 0, Math.PI * 2); ctx.fillStyle = POZ_RENK.giris; ctx.fill();
        }
        const net = hesapla(islemBicimi(c, c.cikis)).net;
        pozEtiket(ctx, x0 + w / 2, yG, `${c.neden === "hedef" ? "Hedef" : c.neden === "stop" ? "Stop" : "Elle"} · net ${fmtR(net)}`,
          net > 0 ? POZ_RENK.karCizgi : POZ_RENK.zararCizgi, "orta");
      } else if (durum.mumlar) {
        const anlik = hesapla(islemBicimi(c, durum.mumlar[durum.i][4])).net;
        pozEtiket(ctx, x0 + w / 2, yG, `${c.kilit ? "Açık" : "Ayarla, sonra → ile başlat"} · net ${fmtR(anlik)}`,
          anlik > 0 ? POZ_RENK.karCizgi : POZ_RENK.zararCizgi, "orta");
      }
    },

    // Açık ve kilitsizken hedef ve stop çizgisinin her yerinden tutulur (yalnızca fiyat taşınır);
    // sağ kenar genişliği taşır; içi yalnızca seçer.
    isabet(c, x, y) {
      const x0 = xHesapla(c.n[0].t), x1 = xHesapla(c.n[1].t);
      const ys = [c.n[0].p, c.n[1].p, c.n[2].p].map(yHesapla);
      if ([x0, x1, ...ys].includes(null)) return null;
      const icinde = x >= Math.min(x0, x1) - YAKINLIK && x <= Math.max(x0, x1) + YAKINLIK &&
                     y >= Math.min(...ys) - YAKINLIK && y <= Math.max(...ys) + YAKINLIK;
      if (!icinde) return null;
      if (c.durum === "acik") {
        if (!c.kilit && Math.abs(y - ys[1]) <= YAKINLIK) return { ti: null, pi: 1 };
        if (!c.kilit && Math.abs(y - ys[2]) <= YAKINLIK) return { ti: null, pi: 2 };
        if (Math.abs(x - x1) <= YAKINLIK) return { ti: 1, pi: null };
      }
      return "govde";
    },

    // Sürüklerken: stop ve hedef girişin doğru tarafında kalır, kutu en az bir mum genişliğinde,
    // hedef ve stop noktası aynı sağ kenarı paylaşır.
    surukleSonrasi(c) {
      const sure = ZD[durum.zd];
      c.n[1].t = c.n[2].t = Math.max(c.n[0].t + sure, c.n[1].t);
      sinirla(c);
      islemKarti();
    },

    // Açık işlemi silmek = iptal: deftere hiçbir şey yazılmaz. Seviyeler henüz kilitlenmediyse
    // işlem daha başlamamıştır, sormadan silinir; kilitlendiyse işlem sürüyordur, bir kez sorulur.
    silmeOnayi: (c) => (c.durum === "acik" && c.kilit ? "Açık işlem iptal edilsin mi? Deftere yazılmaz." : null),
    silinince(c) {
      if (c.durum === "acik") bildir("İşlem iptal edildi; deftere yazılmadı.", "info");
      islemKarti();
    },

    olcek: (c) => (c.durum === "acik" ? [c.n[1].p, c.n[2].p] : null),

    eksen(c) {
      if (c.durum !== "acik") return null;
      const stil = cizimStili(c);
      return [
        { p: c.n[1].p, renk: stil.kar },
        { p: c.n[2].p, renk: stil.zarar },
        { p: c.n[0].p, renk: stil.giris },
      ];
    },
  };
}
cizim.turEkle("long", pozisyonTuru("long"));
cizim.turEkle("short", pozisyonTuru("short"));

// Kutunun içine ya da kenarına küçük etiket.
function pozEtiket(ctx, x, y, yazi, renk, konum) {
  ctx.font = "11px system-ui, sans-serif";
  const w = ctx.measureText(yazi).width + 10, h = 17;
  const yy = konum === "ust" ? y - h - 2 : konum === "alt" ? y + 2 : y - h / 2;
  ctx.fillStyle = renk;
  ctx.beginPath(); ctx.roundRect(x - w / 2, yy, w, h, 3); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.textBaseline = "middle"; ctx.textAlign = "center";
  ctx.fillText(yazi, x, yy + h / 2 + 0.5);
  ctx.textAlign = "start";
}

// ─── Açma ────────────────────────────────────────────────────────────────────
// Giriş her zaman son kapanış. Tıklanan fiyat girişin stop tarafındaysa stop oraya konur
// (long'da girişin altı, short'ta üstü); hedef 2R. Başka yere tıklanırsa ekrana göre başlar.
function pozisyonAc(tur, tiklanan) {
  if (!durum.replay) return bildir("İşlem yalnızca replay'de açılır: önce Replay'e bas ve başlangıç mumunu seç.", "warning");
  if (acikPozisyon()) return bildir("Zaten açık bir işlem var. Önce onu kapat.", "warning");
  if (durum.i >= durum.mumlar.length - 1) return bildir("Verinin sonundasın; işlem açılamaz.", "warning");

  const m = durum.mumlar[durum.i], sure = ZD[durum.zd];
  const giris = m[4], k = tur === "long" ? 1 : -1;
  const ekran = gorunenAralik();
  const varsayilanRisk = (ekran.fiyat || giris * 0.02) * BAS_STOP_ORANI;
  const tikRisk = tiklanan ? k * (giris - tiklanan.p) : 0;
  const risk = tikRisk > giris * 0.0005 && tikRisk > varsayilanRisk * 0.15 ? tikRisk : varsayilanRisk;
  const t0 = m[0] + sure;                  // son mumun kapanış anı
  const t1 = t0 + Math.max(MIN_GENISLIK, Math.round(ekran.mum * BAS_GENISLIK_ORANI)) * sure;
  const c = {
    id: yeniId(), tur, durum: "acik", kilit: false,
    zd: durum.zd, stratejiId: $("#strateji").value, girisMumu: m[0],
    n: [{ t: t0, p: giris }, { t: t1, p: giris + k * 2 * risk }, { t: t1, p: giris - k * risk }],
  };
  cizimler().push(c);
  cizim.secili = c.id;
  cizimKaydet();
  aracSec("imlec");
  kutuyuGoster(c);
  islemKarti();
  bildir(`${tur === "long" ? "Long" : "Short"} açıldı: giriş ${fiyatYaz(giris)}. Stop ve hedefi sürükleyip ayarla; sonraki mumda kilitlenir.`, "info");
}
// Kutunun sağ kenarı ekranın dışındaysa grafiği sola kaydır: kenar ve tutamağı görünsün.
function kutuyuGoster(c) {
  const r = gorunenDizi();
  const sag = zamandanDizi(c.n[1].t) + 3;
  if (r && sag > r.to) gorunumuKur(r.from + (sag - r.to), sag); // pencere oraya yetmiyorsa taşınır
}

// ─── Her yeni mumda ──────────────────────────────────────────────────────────
// Açık işlem varsa: seviyeleri kilitle, yeni mumun stop ya da hedefe değip değmediğine bak.
// Aynı mum ikisine de değdiyse STOP sayılır: mumun içinde hangisine önce gidildiği bilinemez,
// kötü senaryoyu varsaymak sonucu olduğundan iyi göstermekten güvenlidir.
function yeniMumdaKontrol() {
  const c = acikPozisyon();
  if (!c) return;
  const m = durum.mumlar[durum.i], sure = ZD[durum.zd];
  if (m[0] < c.n[0].t) return; // girişten önceki mum (olmamalı, ama güvenlik)
  c.kilit = true;

  const k = yonKatsayi(c), [, acilis, yuksek, dusuk] = m;
  const stop = c.n[2].p, hedef = c.n[1].p;
  const stopaDegdi = k === 1 ? dusuk <= stop : yuksek >= stop;
  const hedefeDegdi = k === 1 ? yuksek >= hedef : dusuk <= hedef;

  if (stopaDegdi) {
    // Mum stopun ötesinde açıldıysa (fiyat boşluğu) dolum stopdan değil açılıştan: daha kötü fiyat.
    const cikis = k === 1 ? Math.min(stop, acilis) : Math.max(stop, acilis);
    return pozisyonKapat(c, cikis, m[0] + sure, "stop");
  }
  if (hedefeDegdi) return pozisyonKapat(c, hedef, m[0] + sure, "hedef");

  // Fiyat kutunun sağ kenarına yaklaştıysa kutuyu uzat
  if (c.n[1].t < m[0] + 3 * sure) c.n[1].t = c.n[2].t = m[0] + 10 * sure;
  cizimKaydet();
  islemKarti();
}
olay.dinle("mum", yeniMumdaKontrol, "pozisyon");

// ─── Kapatma ve deftere yazma ────────────────────────────────────────────────
function pozisyonKapat(c, cikis, cikisT, neden) {
  c.durum = "kapali";
  c.kilit = true;
  c.kilitli = true;
  c.cikis = cikis;
  c.cikisT = cikisT;
  c.neden = neden;
  c.n[1].t = c.n[2].t = Math.max(c.n[1].t, cikisT);

  // Deftere yaz. Depo taze okunur: defter sayfası açıksa arada bir şey eklemiş olabilir.
  const islem = {
    id: yeniId(), olusturma: Date.now(),
    stratejiId: c.stratejiId, parite: durum.parite, zd: c.zd,
    tarih: new Date(c.girisMumu * 1000).toISOString().slice(0, 10),
    yon: c.tur, giris: c.n[0].p, stop: c.n[2].p, hedef: c.n[1].p, cikis,
    link: "", not: [`Replay · ${neden === "hedef" ? "hedef" : neden === "stop" ? "stop" : "elle kapatıldı"}`, (c.not || "").trim()].filter(Boolean).join(" · "),
  };
  const d = depoOku();
  d.islemler.push(islem);
  const yazildi = depoYaz(d);
  c.islemId = yazildi ? islem.id : null;
  cizimKaydet();
  oturumaEkle(islem); // yüzen replay çubuğundaki oturum özeti (js/replay.js)

  const { net, brut } = hesapla(islem);
  if (yazildi) uzunBildir(`İşlem kapandı (${neden}) · net ${fmtR(net)} (brüt ${fmtR(brut)}) · deftere yazıldı`, net > 0 ? "success" : "error");
  islemKarti();
  yenidenCiz();
}

// Kapanış sonucu, eski sağ paneldeki "Son işlem" satırının yerini tutar; okunacak kadar kalsın diye
// ortak.js'teki bildir()'in 3 saniyesi yerine 5 saniye ekranda durur. Görünüşü bildir() ile aynı.
function uzunBildir(mesaj, tur, ms = 5000) {
  const el = document.createElement("div");
  el.className = `alert alert-${tur} alert-soft text-sm shadow-sm`;
  el.textContent = mesaj;
  $("#toast").appendChild(el);
  setTimeout(guvenli("pozisyon", () => el.remove()), ms);
}

// ─── Strateji (üst çubuk) ────────────────────────────────────────────────────
function stratejileriDoldur() {
  const s = depoOku().stratejiler;
  const secim = $("#strateji");
  const onceki = secim.value || ayar.stratejiId;
  // Strateji isteğe bağlı: seçilmezse işlem defterde "stratejisiz" olarak durur.
  secim.innerHTML = `<option value="">— Stratejisiz —</option>` +
    s.map((x) => `<option value="${x.id}">${kacis(x.ad)}${x.kart ? " · " + kacis(x.kart) : ""}</option>`).join("");
  secim.value = s.some((x) => x.id === onceki) ? onceki : "";
}
dinle("#strateji", "change", (e) => { ayar.stratejiId = e.target.value; ayarKaydet(); }, "pozisyon");
// Defter sayfasında strateji eklenince buradaki liste de yenilenir.
dinle(window, "storage", (e) => { if (e.key === DEPO_ANAHTARI) stratejileriDoldur(); }, "pozisyon");

// ─── Açık işlem kartı ────────────────────────────────────────────────────────
// Grafiğin sol üstünde yüzen kart, yalnızca işlem açıkken görünür. Grafik kutusunun içinde değil
// kardeşi olduğu için üstündeki tıklama, sürükleme ve tekerlek grafiğe hiç ulaşmaz.
// Kart her mumda ve stop/hedef her sürüklendiğinde güncellenir. Her seferinde baştan yazılsaydı,
// içindeki bir kutuya yazarken (ör. oynatma sürerken nota) odak ve imleç her mumda kaybolurdu. Bu
// yüzden iskelet yalnızca biçimi değişince (yeni işlem, kilitlenme, küçültme) yazılır; sayılar yerinde
// güncellenir.
let kartBicimi = "";

function kartIskeleti(c, kucuk) {
  const rozet = `<span class="badge badge-sm badge-soft ${c.tur === "long" ? "badge-success" : "badge-error"}">${c.tur === "long" ? "Long" : "Short"} · ${c.zd}</span>`;
  const dugme = (eylem, isaret, baslik) =>
    `<button type="button" data-kart="${eylem}" class="btn btn-ghost btn-xs btn-square shrink-0 text-base" title="${baslik}" aria-label="${baslik}">${isaret}</button>`;
  if (kucuk) {
    return `<div class="flex items-center gap-2">${rozet}
      <span data-deger="net" class="font-semibold tabular-nums"></span>
      <span class="ml-auto">${dugme("buyut", "+", "Kartı aç")}</span></div>`;
  }
  const satir = (ad, anahtar, sinif = "") =>
    `<div class="flex justify-between gap-2"><span class="text-base-content/60">${ad}</span><span data-deger="${anahtar}" class="tabular-nums ${sinif}"></span></div>`;
  const kutu = (anahtar, ad) =>
    `<label><span class="text-base-content/60">${ad}</span><input data-seviye="${anahtar}" class="input input-xs w-full tabular-nums"></label>`;
  return `
    <div class="mb-2 flex items-center gap-2">${rozet}
      <span class="flex-1 text-right text-xs leading-tight ${c.kilit ? "text-base-content/50" : "text-warning"}">${c.kilit ? "Seviyeler kilitli" : "Sonraki mumda kilitlenir"}</span>
      ${dugme("kucult", "−", "Tek satıra küçült")}
    </div>
    ${c.kilit ? "" : `<div class="mb-2 grid grid-cols-3 gap-1.5 text-xs">${kutu("stop", "Stop")}${kutu("hedef", "Hedef")}${kutu("rr", "R:R")}</div>`}
    <div class="space-y-0.5">
      ${satir("Giriş", "giris")}${satir("Stop", "stop", "text-error")}${satir("Hedef", "hedef", "text-success")}
      ${satir("1R", "risk")}${satir("Planlanan", "plan")}${satir("Maliyet (%1)", "maliyet", "text-error")}
      <div class="mt-1 border-t border-base-300 pt-1 font-semibold">${satir("Anlık net", "net")}</div>
    </div>
    <p data-deger="uyari" class="mt-2 hidden text-xs text-warning">Maliyet 1R'nin yarısını aşıyor: stop fiyata göre çok dar.</p>
    <input id="islem-not" class="input input-sm mt-3 w-full" placeholder="Not (isteğe bağlı)" value="${kacis(c.not || "")}">
    <button type="button" data-kart="kapat" data-deger="kapat" class="btn btn-sm btn-outline mt-2 w-full"></button>`;
}

// kutulariYaz: Stop/Hedef/R:R kutularını odaktaki kutu dahil yeniden yaz (bir değer uygulandıktan sonra).
function islemKarti(kutulariYaz = false) {
  const kart = $("#islem-karti");
  const c = durum.mumlar ? acikPozisyon() : null;
  $("#strateji").disabled = !!c;
  kart.classList.toggle("hidden", !c);
  if (!c) {
    kart.innerHTML = "";
    kartBicimi = "";
    return;
  }
  const kucuk = !!ayar.kartKucuk;
  const bicim = `${c.id}|${c.kilit}|${kucuk}`;
  if (bicim !== kartBicimi) {
    kart.innerHTML = kartIskeleti(c, kucuk);
    kart.classList.toggle("py-2", kucuk); // tek satırlık kart daha ince
    kartBicimi = bicim;
  }

  const kapanis = durum.mumlar[durum.i][4];
  const h = hesapla(islemBicimi(c, kapanis));
  const yaz = (ad, metin, sinif) => {
    const el = kart.querySelector(`[data-deger="${ad}"]`);
    if (!el) return;
    el.textContent = metin;
    if (sinif === undefined) return;
    // toggle(…, zorla) sınıf zaten istenen hâldeyse özniteliğe hiç yazmaz. remove + add her mumda "class"
    // özniteliğini yeniden yazıyordu; Tailwind'in tarayıcı derleyicisi her yazımda bütün sayfayı tarıyor ve
    // bir performance kaydı bırakıyordu.
    for (const s of ["text-success", "text-error"]) el.classList.toggle(s, s === sinif);
  };
  yaz("giris", fiyatYaz(c.n[0].p));
  yaz("stop", fiyatYaz(c.n[2].p));
  yaz("hedef", fiyatYaz(c.n[1].p));
  yaz("risk", fiyatYaz(h.risk));
  yaz("plan", fmtR(h.planRR));
  yaz("maliyet", fmtR(-h.maliyet));
  yaz("net", (kucuk ? "net " : "") + fmtR(h.net), renk(h.net));
  yaz("kapat", `Şimdi kapat (${fiyatYaz(kapanis)})`);
  kart.querySelector('[data-deger="uyari"]')?.classList.toggle("hidden", !(h.maliyet > 0.5));
  // Yazılmakta olan kutunun değerine dokunulmaz; yoksa her mumda yazılan silinirdi.
  const deger = { stop: fiyatYaz(c.n[2].p), hedef: fiyatYaz(c.n[1].p), rr: h.planRR.toFixed(2) };
  kart.querySelectorAll("[data-seviye]").forEach((el) => {
    if (kutulariYaz || el !== document.activeElement) el.value = deger[el.dataset.seviye];
  });
}

dinle("#islem-karti", "input", (e) => {
  if (e.target.id !== "islem-not") return;
  const c = acikPozisyon();
  if (c) { c.not = e.target.value; cizimKaydet(); }
}, "pozisyon");
// Stop / Hedef / R:R kutularına yazılan değer: Enter'a basınca ya da kutudan çıkınca uygulanır.
dinle("#islem-karti", "change", (e) => {
  const tur = e.target.dataset?.seviye;
  const c = acikPozisyon();
  if (!tur || !c || c.kilit) return;
  const v = sayiOku(e.target.value);
  if (!isFinite(v) || v <= 0) return islemKarti(true);
  const g = c.n[0].p, k = yonKatsayi(c);
  // Stop değişince hedef fiyatı yerinde kalır (R:R değişir); R:R yazılınca hedef ona göre taşınır.
  if (tur === "stop") c.n[2].p = v;
  else if (tur === "hedef") c.n[1].p = v;
  else c.n[1].p = g + k * v * Math.abs(g - c.n[2].p);
  sinirla(c);
  cizimKaydet();
  islemKarti(true);
  yenidenCiz();
}, "pozisyon");
dinle("#islem-karti", "keydown", (e) => { if (e.key === "Enter" && e.target.dataset?.seviye) e.target.blur(); }, "pozisyon");

dinle("#islem-karti", "click", (e) => {
  const eylem = e.target.closest("[data-kart]")?.dataset.kart;
  if (!eylem) return;
  if (eylem === "kapat") {
    const c = acikPozisyon();
    if (!c) return;
    durdur();
    const m = durum.mumlar[durum.i];
    pozisyonKapat(c, m[4], m[0] + ZD[durum.zd], "elle");
    return;
  }
  // Küçültme tercihi saklanır: sonraki işlem de aynı boyda açılır.
  ayar.kartKucuk = eylem === "kucult";
  ayarKaydet();
  islemKarti();
}, "pozisyon");

// Açık işlem varken parite, zaman dilimi ve başlangıç değişmez: yeni dilimin ilk mumu girişten
// önceki fiyatları içerebilir ve stop/hedef kontrolü yanlış mumlara bakar.
engeller.push(() => (durum.mumlar && acikPozisyon() ? "Açık işlem varken parite, zaman dilimi ya da replay başlangıcı değiştirilemez. Önce işlemi kapat ya da iptal et." : null));

olay.dinle("kurulum", () => islemKarti(), "pozisyon");
stratejileriDoldur();
islemKarti(); // veri bu dosyadan önce hazır olduysa ilk kurulum kaçmış olabilir

modulHazir("pozisyon");
