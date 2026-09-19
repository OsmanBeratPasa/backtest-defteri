"use strict";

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

const POZ_RENK = {
  kar: "rgba(8,153,129,.18)", karCizgi: "#089981",
  zarar: "rgba(242,54,69,.18)", zararCizgi: "#f23645",
  giris: "#787b86",
};
const VARSAYILAN_GENISLIK = 25; // kutunun ilk genişliği, mum sayısı

const acikPozisyon = () => cizimler().find((c) => (c.tur === "long" || c.tur === "short") && c.durum === "acik") || null;
const yonKatsayi = (c) => (c.tur === "long" ? 1 : -1);

// Son 14 mumun ortalama gerçek aralığı (yalnızca açılmış mumlardan). Varsayılan stop mesafesi.
function atr(uzunluk = 14) {
  const m = durum.mumlar, bas = Math.max(1, durum.i - uzunluk + 1);
  let toplam = 0, sayi = 0;
  for (let j = bas; j <= durum.i; j++) {
    const onceki = m[j - 1][4];
    toplam += Math.max(m[j][2] - m[j][3], Math.abs(m[j][2] - onceki), Math.abs(m[j][3] - onceki));
    sayi++;
  }
  return toplam / sayi;
}

// Kutudaki işlemi ortak.js'teki hesapla() ile aynı biçime çevirir.
const islemBicimi = (c, cikis) => ({ yon: c.tur, giris: c.n[0].p, hedef: c.n[1].p, stop: c.n[2].p, cikis });

// ─── Çizim türü ──────────────────────────────────────────────────────────────
function pozisyonTuru(tur) {
  return {
    govdeSabit: true, // gövdeden sürüklenmez: giriş fiyatı değişmemeli
    tutamaklar: (c) => (c.durum === "acik" && !c.kilit
      ? [{ ti: 1, pi: 1, t: c.n[1].t, p: c.n[1].p }, { ti: 2, pi: 2, t: c.n[2].t, p: c.n[2].p }] : []),

    ciz(ctx, c) {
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
      etiket(ctx, x0 + w / 2, yH, `Hedef ${fiyatYaz(c.n[1].p)} · ${fmtR(h.planRR)}`, POZ_RENK.karCizgi, yH < yG ? "ust" : "alt");
      etiket(ctx, x0 + w / 2, yS, `Stop ${fiyatYaz(c.n[2].p)} · −1R`, POZ_RENK.zararCizgi, yS < yG ? "ust" : "alt");

      if (c.durum === "kapali") {
        // Girişten çıkışa kesikli çizgi ve sonuç etiketi
        const xc = xHesapla(c.cikisT), yc = yHesapla(c.cikis);
        if (xc != null && yc != null) {
          ctx.setLineDash([4, 3]); ctx.strokeStyle = POZ_RENK.giris;
          ctx.beginPath(); ctx.moveTo(x0, yG); ctx.lineTo(xc, yc); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(xc, yc, 3.5, 0, Math.PI * 2); ctx.fillStyle = POZ_RENK.giris; ctx.fill();
        }
        const net = hesapla(islemBicimi(c, c.cikis)).net;
        etiket(ctx, x0 + w / 2, yG, `${c.neden === "hedef" ? "Hedef" : c.neden === "stop" ? "Stop" : "Elle"} · net ${fmtR(net)}`,
          net > 0 ? POZ_RENK.karCizgi : POZ_RENK.zararCizgi, "orta");
      } else if (durum.mumlar) {
        const anlik = hesapla(islemBicimi(c, durum.mumlar[durum.i][4])).net;
        etiket(ctx, x0 + w / 2, yG, `${c.kilit ? "Açık" : "Ayarla, sonra → ile başlat"} · net ${fmtR(anlik)}`,
          anlik > 0 ? POZ_RENK.karCizgi : POZ_RENK.zararCizgi, "orta");
      }
    },

    isabet(c, x, y) {
      const x0 = xHesapla(c.n[0].t), x1 = xHesapla(c.n[1].t);
      const ys = [c.n[0].p, c.n[1].p, c.n[2].p].map(yHesapla);
      if ([x0, x1, ...ys].includes(null)) return null;
      const icinde = x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && y >= Math.min(...ys) && y <= Math.max(...ys);
      return icinde ? "govde" : null;
    },

    // Sürüklerken: iki tutamak da kutunun sağ kenarını taşır; stop ve hedef girişin doğru
    // tarafında kalmak zorunda, kutu en az bir mum genişliğinde.
    surukleSonrasi(c) {
      const sure = ZD[durum.zd];
      const suruklenen = cizim.surukle?.tutamak?.ti === 2 ? c.n[2].t : c.n[1].t;
      const t1 = Math.max(c.n[0].t + sure, suruklenen);
      c.n[1].t = c.n[2].t = t1;
      const g = c.n[0].p, k = yonKatsayi(c), min = g * 0.0005;
      if ((c.n[1].p - g) * k < min) c.n[1].p = g + k * min;
      if ((g - c.n[2].p) * k < min) c.n[2].p = g - k * min;
      panel();
    },

    // Açık işlemi silmek = iptal: deftere hiçbir şey yazılmaz. Seviyeler henüz kilitlenmediyse
    // işlem daha başlamamıştır, sormadan silinir; kilitlendiyse işlem sürüyordur, bir kez sorulur.
    silmeOnayi: (c) => (c.durum === "acik" && c.kilit ? "Açık işlem iptal edilsin mi? Deftere yazılmaz." : null),
    silinince(c) {
      if (c.durum === "acik") bildir("İşlem iptal edildi; deftere yazılmadı.", "info");
      panel();
    },

    eksen: (c) => c.durum !== "acik" ? null : [
      { p: c.n[1].p, renk: POZ_RENK.karCizgi },
      { p: c.n[2].p, renk: POZ_RENK.zararCizgi },
      { p: c.n[0].p, renk: POZ_RENK.giris },
    ],
  };
}
cizim.turler.long = pozisyonTuru("long");
cizim.turler.short = pozisyonTuru("short");

// Kutunun içine ya da kenarına küçük etiket.
function etiket(ctx, x, y, yazi, renk, konum) {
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
function pozisyonAc(tur) {
  if (acikPozisyon()) return bildir("Zaten açık bir işlem var. Önce onu kapat.", "warning");
  if (durum.i >= durum.mumlar.length - 1) return bildir("Verinin sonundasın; işlem açılamaz.", "warning");

  const m = durum.mumlar[durum.i], sure = ZD[durum.zd];
  const giris = m[4], a = atr(), k = tur === "long" ? 1 : -1;
  const t0 = m[0] + sure;                  // son mumun kapanış anı
  const t1 = t0 + VARSAYILAN_GENISLIK * sure;
  const c = {
    id: yeniId(), tur, durum: "acik", kilit: false,
    zd: durum.zd, stratejiId: $("#strateji").value, girisMumu: m[0],
    n: [{ t: t0, p: giris }, { t: t1, p: giris + k * 2 * a }, { t: t1, p: giris - k * a }],
  };
  cizimler().push(c);
  cizim.secili = c.id;
  cizimKaydet();
  aracSec("imlec");
  panel();
  bildir(`${tur === "long" ? "Long" : "Short"} açıldı: giriş ${fiyatYaz(giris)}. Stop ve hedefi sürükleyip ayarla; sonraki mumda kilitlenir.`, "info");
}
cizim.baslaticilar.long = () => pozisyonAc("long");
cizim.baslaticilar.short = () => pozisyonAc("short");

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
  panel();
}
dinleyiciler.mum.push(yeniMumdaKontrol);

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
    link: "", not: [`Replay · ${neden === "hedef" ? "hedef" : neden === "stop" ? "stop" : "elle kapatıldı"}`, $("#islem-not")?.value.trim()].filter(Boolean).join(" · "),
  };
  const d = depoOku();
  d.islemler.push(islem);
  const yazildi = depoYaz(d);
  c.islemId = yazildi ? islem.id : null;
  cizimKaydet();

  const net = hesapla(islem).net;
  if (yazildi) bildir(`İşlem kapandı (${neden}) · net ${fmtR(net)} · deftere yazıldı`, net > 0 ? "success" : "error");
  sonKapanan = { neden, net, brut: hesapla(islem).brut };
  panel();
  yenidenCiz();
}

let sonKapanan = null;

// ─── Sağ panel ───────────────────────────────────────────────────────────────
function stratejileriDoldur() {
  const s = depoOku().stratejiler;
  const secim = $("#strateji");
  const onceki = secim.value || ayar.stratejiId;
  // Strateji isteğe bağlı: seçilmezse işlem defterde "stratejisiz" olarak durur.
  secim.innerHTML = `<option value="">— Stratejisiz —</option>` +
    s.map((x) => `<option value="${x.id}">${kacis(x.ad)}${x.kart ? " · " + kacis(x.kart) : ""}</option>`).join("");
  secim.value = s.some((x) => x.id === onceki) ? onceki : "";
}
$("#strateji").addEventListener("change", (e) => { ayar.stratejiId = e.target.value; ayarKaydet(); });
// Defter sayfasında strateji eklenince buradaki liste de yenilenir.
window.addEventListener("storage", (e) => { if (e.key === DEPO_ANAHTARI) stratejileriDoldur(); });

function satir(ad, deger, sinif = "") {
  return `<div class="flex justify-between"><span class="text-base-content/60">${ad}</span><span class="tabular-nums ${sinif}">${deger}</span></div>`;
}

function panel() {
  const kutu = $("#islem-kutusu");
  const c = durum.mumlar ? acikPozisyon() : null;
  $("#strateji").disabled = !!c;

  if (!c) {
    const son = sonKapanan
      ? `<div class="mb-3 rounded-box bg-base-200 px-3 py-2 text-sm">Son işlem: ${sonKapanan.neden} ·
           <b class="${renk(sonKapanan.net)}">net ${fmtR(sonKapanan.net)}</b>
           <span class="text-base-content/50">(brüt ${fmtR(sonKapanan.brut)})</span></div>` : "";
    kutu.innerHTML = son + `<p class="text-sm leading-relaxed text-base-content/70">
      Soldan <b>Long</b> ya da <b>Short</b> pozisyonu seçip grafiğe tıkla. Giriş, son mumun kapanışından olur.
      Stop 1×ATR, hedef 2R'de başlar; tutamaklarından sürükleyerek ayarla.</p>`;
    return;
  }

  const kapanis = durum.mumlar[durum.i][4];
  const h = hesapla(islemBicimi(c, kapanis));
  kutu.innerHTML = `
    <div class="mb-2 flex items-center justify-between">
      <span class="badge badge-soft ${c.tur === "long" ? "badge-success" : "badge-error"}">${c.tur === "long" ? "Long" : "Short"} · ${c.zd}</span>
      <span class="text-xs ${c.kilit ? "text-base-content/50" : "text-warning"}">${c.kilit ? "Seviyeler kilitli" : "Sonraki mumda kilitlenir"}</span>
    </div>
    <div class="space-y-0.5 text-sm">
      ${satir("Giriş", fiyatYaz(c.n[0].p))}
      ${satir("Stop", fiyatYaz(c.n[2].p), "text-error")}
      ${satir("Hedef", fiyatYaz(c.n[1].p), "text-success")}
      ${satir("1R", fiyatYaz(h.risk))}
      ${satir("Planlanan", fmtR(h.planRR))}
      ${satir("Maliyet (%1)", fmtR(-h.maliyet), "text-error")}
      <div class="mt-1 border-t border-base-300 pt-1 font-semibold">${satir("Anlık net", fmtR(h.net), renk(h.net))}</div>
    </div>
    ${h.maliyet > 0.5 ? `<p class="mt-2 text-xs text-warning">Maliyet 1R'nin yarısını aşıyor: stop fiyata göre çok dar.</p>` : ""}
    <input id="islem-not" class="input input-sm mt-3 w-full" placeholder="Not (isteğe bağlı)" value="${kacis(c.not || "")}">
    <button id="simdi-kapat" class="btn btn-sm btn-outline mt-2 w-full">Şimdi kapat (${fiyatYaz(kapanis)})</button>`;
}

$("#islem-kutusu").addEventListener("input", (e) => {
  if (e.target.id !== "islem-not") return;
  const c = acikPozisyon();
  if (c) { c.not = e.target.value; cizimKaydet(); }
});
$("#islem-kutusu").addEventListener("click", (e) => {
  if (e.target.id !== "simdi-kapat") return;
  const c = acikPozisyon();
  if (!c) return;
  durdur();
  const m = durum.mumlar[durum.i];
  pozisyonKapat(c, m[4], m[0] + ZD[durum.zd], "elle");
});

// Açık işlem varken parite, zaman dilimi ve başlangıç değişmez: yeni dilimin ilk mumu girişten
// önceki fiyatları içerebilir ve stop/hedef kontrolü yanlış mumlara bakar.
engeller.push(() => (durum.mumlar && acikPozisyon() ? "Açık işlem varken parite, zaman dilimi ya da tarih değiştirilemez. Önce işlemi kapat." : null));

dinleyiciler.kurulum.push(panel);
stratejileriDoldur();
aracCubugu();
