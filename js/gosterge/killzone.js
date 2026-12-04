"use strict";

// ICT killzone'ları (Tur 30). js/gosterge/cekirdek.js'ten sonra yüklenir.
//
// Killzone: kurumsal işlemin yoğunlaştığı, ICT'nin New York saatiyle tanımladığı zaman aralıkları. Saatler hep New York
// yerel saatidir (yaz saati dahil); grafiğin saatine ortak.js'teki nydenGrafik ile çevrilir: kriptoda UTC'ye (yazın
// +4, kışın +5 saat), forexte NY+7 seans saatine (sabit +7). Varsayılanlar (NY saati):
//   Asya           20:00 – 00:00
//   Londra         02:00 – 05:00
//   New York       07:00 – 10:00
//   Londra kapanış 10:00 – 12:00
// Her biri ayrı açılıp kapanır (ayar.killzone). Tasarım (Tur 36, TradingView'deki TFO / EonMetrics killzone'ları gibi):
// her killzone, kendi en yüksek ile en düşük fiyatı arasında soluk dolgulu, ince kenarlı bir kutu; adı kutunun üst
// kenarının üstünde. "Pivotlar" açıksa kutunun yüksek ve düşüğü kutunun sağından yatay çizgi olarak uzar ve fiyat o
// seviyeye ilk değdiği mumda biter (likidite alındı); hiç değmediyse grafiğin sağ kenarına kadar sürer. Pivot yalnız
// her killzone'un en son açılmış seansında çizilir (Tur 37, Osman: "geçmiş seansların çizgileri görünmesin, yalnız
// mevcut"); geçmiş günlerin kutusu kalır, çizgisi gelmez. O seansın kutusu ekranın solunda kalmış olabilir: hesap
// ekranın KZ_GERI_GUN gün öncesinden başlar.
// Mumların arkasına çizilir (zOrder "bottom").
// Yalnız açılmış mumlar (0..durum.i) kullanılır: replay'de sürmekte olan killzone o ana kadar çizilir, gelecek görünmez.
// Gün içi dilimlerde (≤ 1h) çizilir; 2h ve üstünde bir killzone bir iki muma düşüp anlamını yitirir.

const KZ_KIMLIK = "killzone";
// [anahtar, ad, NY başlangıcı (dk), süre (dk), Masa rengi]
const KZ_BOLGELER = [
  ["asya", "Asya", 20 * 60, 240, "gosterge-1"],
  ["londra", "Londra", 2 * 60, 180, "gosterge-4"],
  ["ny", "New York", 7 * 60, 180, "uyari"],
  ["kapanis", "Londra kapanış", 10 * 60, 120, "gosterge-2"],
];
const KZ_EN_BUYUK_ZD = 3600;
const KZ_EN_COK_GUN = 400; // ekranda bundan çok gün varsa (çok uzaklaşınca) çizilmez: kutular zaten okunmaz
const KZ_GERI_GUN = 4;      // ekranın solundaki bu kadar günün killzone'u da hesaplanır: pivotları ekrana uzayabilir
                            // (forexte hafta sonu: Pazartesi sabahı en son Londra seansı Cuma'nınki)

function kzAyar() {
  const a = ayar.killzone && typeof ayar.killzone === "object" ? ayar.killzone : {};
  const sonuc = { seviye: typeof a.seviye === "boolean" ? a.seviye : true };
  for (const [k] of KZ_BOLGELER) sonuc[k] = typeof a[k] === "boolean" ? a[k] : k !== "kapanis";
  return sonuc;
}
function kzAyarYaz(degisiklik) {
  ayar.killzone = { ...kzAyar(), ...degisiklik };
  ayarKaydet();
  kzKatmani.guncelle();
}

// Dizide zamanı t'den küçük olmayan ilk mumun indeksi (ikili arama).
function kzIlkMum(m, t) {
  let lo = 0, hi = m.length;
  while (lo < hi) { const o = (lo + hi) >> 1; if (m[o][0] < t) lo = o + 1; else hi = o; }
  return lo;
}

// İlk değiş: j > jb, j <= durum.i içinde yüksek pivota (ust) ya da düşük pivota değen ilk mumun indeksi; yoksa -1.
function kzDegis(m, jb, fiyat, ust) {
  for (let j = jb + 1; j <= durum.i; j++) if (ust ? m[j][2] >= fiyat : m[j][3] <= fiyat) return j;
  return -1;
}

// Her killzone'un en son açılmış (0..durum.i içinde mumu olan) seansının ilk mumu: anahtar → ja. Pivot yalnız ona çizilir.
function kzSonSeanslar(m, p, a) {
  const sonuc = new Map(), gun = Math.floor(nySaati(p, m[durum.i][0]) / 86400);
  for (let g = gun - KZ_GERI_GUN; g <= gun; g++) {
    for (const bolge of KZ_BOLGELER) {
      if (!a[bolge[0]]) continue;
      const t0 = nydenGrafik(p, g * 86400 + bolge[2] * 60), ja = kzIlkMum(m, t0);
      if (ja <= durum.i && m[ja][0] < t0 + bolge[3] * 60) sonuc.set(bolge[0], ja);
    }
  }
  return sonuc;
}

// Ekrana (ya da pivotuyla ekrana) düşen, açılmış mumlardaki killzone'lar:
// [{ bolge, ja, jb, yuksek, dusuk, pivot, yBit, dBit }]. pivot: bu killzone'un en son seansı mı (pivotu yalnız onun
// çizilir). yBit/dBit: pivotun alındığı mum, alınmadıysa ya da pivotu yoksa -1. Saf: durum, ayar okur.
function kzAraliklar() {
  if (!durum.mumlar || !(ZD[durum.zd] <= KZ_EN_BUYUK_ZD)) return [];
  const r = gorunenDizi();
  if (!r) return [];
  const m = durum.mumlar, p = durum.parite, a = kzAyar();
  const bas = Math.max(0, Math.floor(r.from)), son = Math.min(durum.i, Math.ceil(r.to));
  if (bas > son) return [];
  // Ekranın NY günleri: bir gün öncesinden başlanır (Asya bir önceki NY akşamı açılır); pivotlar için birkaç gün daha.
  const nyEkran = Math.floor(nySaati(p, m[bas][0]) / 86400) - 1, nySon = Math.floor(nySaati(p, m[son][0]) / 86400);
  if (nySon - nyEkran > KZ_EN_COK_GUN) return [];
  const nyBas = nyEkran - (a.seviye ? KZ_GERI_GUN : 0);
  const sonSeans = a.seviye ? kzSonSeanslar(m, p, a) : new Map();
  const sonuc = [];
  for (let gun = nyBas; gun <= nySon; gun++) {
    for (const bolge of KZ_BOLGELER) {
      if (!a[bolge[0]]) continue;
      const t0 = nydenGrafik(p, gun * 86400 + bolge[2] * 60), t1 = t0 + bolge[3] * 60;
      const ja = kzIlkMum(m, t0), jb = Math.min(kzIlkMum(m, t1) - 1, durum.i);
      if (ja > jb || ja > son) continue;
      let yuksek = -Infinity, dusuk = Infinity;
      for (let j = ja; j <= jb; j++) { if (m[j][2] > yuksek) yuksek = m[j][2]; if (m[j][3] < dusuk) dusuk = m[j][3]; }
      const pivot = sonSeans.get(bolge[0]) === ja;
      const yBit = pivot ? kzDegis(m, jb, yuksek, true) : -1, dBit = pivot ? kzDegis(m, jb, dusuk, false) : -1;
      // Kutusu ekranın solunda kalan killzone yalnız pivotu ekrana uzanıyorsa tutulur.
      if (jb < bas && !(pivot && [yBit, dBit].some((e) => e < 0 || e >= bas))) continue;
      sonuc.push({ bolge, ja, jb, yuksek, dusuk, pivot, yBit, dBit });
    }
  }
  return sonuc;
}

function kzCiz(ctx, boyut) {
  if (!gosterge.acik(KZ_KIMLIK)) return;
  ctx.font = "11px system-ui, sans-serif";
  ctx.textBaseline = "bottom";
  ctx.lineWidth = 1;
  const y = (f) => { const v = mumSerisi.priceToCoordinate(f); return v == null ? null : Math.round(v) + 0.5; };
  for (const z of kzAraliklar()) {
    const x0 = diziX(z.ja - 0.5), x1 = diziX(z.jb + 0.5), yu = y(z.yuksek), yd = y(z.dusuk);
    if (x0 == null || x1 == null || yu == null || yd == null) continue;
    const renk = masaRengi(z.bolge[4]);
    ctx.strokeStyle = renk;
    ctx.fillStyle = renk;
    if (x1 >= 0 && x0 <= boyut.width) {
      const sx0 = Math.round(x0) + 0.5, sx1 = Math.round(x1) - 0.5;
      ctx.globalAlpha = 0.12;
      ctx.fillRect(sx0, yu, sx1 - sx0, yd - yu);
      ctx.globalAlpha = 0.7;
      ctx.strokeRect(sx0, yu, sx1 - sx0, Math.max(0, yd - yu));
      if (x1 - x0 > 24) {
        ctx.globalAlpha = 0.95;
        ctx.save();
        const ty = Math.max(14, yu - 3);
        ctx.beginPath(); ctx.rect(x0, ty - 14, Math.max(x1 - x0, 90), 15); ctx.clip();
        ctx.fillText(z.bolge[1], x0 + 2, ty);
        ctx.restore();
      }
    }
    if (z.pivot) {
      ctx.globalAlpha = 0.6;
      for (const [yy, bit] of [[yu, z.yBit], [yd, z.dBit]]) {
        const ex = bit < 0 ? boyut.width : diziX(bit);
        if (ex == null || ex <= x1 || ex < 0 || x1 > boyut.width) continue;
        ctx.beginPath(); ctx.moveTo(Math.max(x1, 0), yy); ctx.lineTo(ex, yy); ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}

const kzKatmani = {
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
            try { kzCiz(ctx, mediaSize); } catch (e) { hataBildir(KZ_KIMLIK, e); }
            ctx.restore();
          });
        },
      }),
    }];
  },
};
mumSerisi.attachPrimitive(kzKatmani);

function kzBilgiYaz() {
  const el = document.querySelector("#kz-bilgi");
  if (!el) return;
  const metin = !gosterge.acik(KZ_KIMLIK) ? "Kapalı"
    : !(ZD[durum.zd] <= KZ_EN_BUYUK_ZD) ? "Yalnız 1h ve altındaki dilimlerde çizilir"
      : `Saatler New York saati; grafikte ${pariteSaatAdi(durum.parite)}`;
  if (el.textContent !== metin) el.textContent = metin;
}

const kzSaat = (dk) => `${String(Math.floor(dk / 60) % 24).padStart(2, "0")}:${String(dk % 60).padStart(2, "0")}`;

gosterge.ekle({
  kimlik: KZ_KIMLIK, ad: "ICT Killzone'ları", kod: "KZ", tur: "seans", sira: 700, varsayilanAcik: false,
  ozet: () => { const a = kzAyar(); return KZ_BOLGELER.filter(([k]) => a[k]).map(([, ad]) => ad).join(" · ") || "Hiçbiri"; },
  kur() { kzKatmani.guncelle(); kzBilgiYaz(); },
  pencere() { kzKatmani.guncelle(); },
  mum() { kzKatmani.guncelle(); },
  sonMum() { kzKatmani.guncelle(); },
  tema() { kzKatmani.guncelle(); },
  menu(kap) {
    kap.innerHTML = `<div class="gosterge-bas">
        ${gosterge.anahtar(KZ_KIMLIK, "var(--m-uyari)", "Killzone")}
        <span class="gosterge-not">New York saati</span>
      </div>
      ${KZ_BOLGELER.map(([k, ad, bas, sure, renk]) => `<label class="onay-kap"><input data-kz="${k}" type="checkbox" class="onay-kutu">
        <span class="hp-cizgi" style="border-color:var(--m-${renk})"></span>${ad} <span class="gosterge-not">${kzSaat(bas)} – ${kzSaat(bas + sure)}</span></label>`).join("")}
      <label class="onay-kap"><input data-kz="seviye" type="checkbox" class="onay-kutu"> Pivotlar <span class="gosterge-not">son seansın yüksek / düşüğü, alınana kadar uzar</span></label>
      <p id="kz-bilgi" class="gosterge-not"></p>`;
    for (const el of kap.querySelectorAll("[data-kz]")) {
      dinle(el, "change", (e) => kzAyarYaz({ [e.target.dataset.kz]: e.target.checked }), KZ_KIMLIK);
    }
  },
  menuYaz() {
    const a = kzAyar();
    for (const el of document.querySelectorAll("[data-kz]")) el.checked = !!a[el.dataset.kz];
    kzBilgiYaz();
  },
});

// Kaydırma/yakınlaştırmada bantlar görünür aralığa göre yeniden hesaplanır (kütüphane zaten yeniden çizer; bilgi satırı için).
grafik.timeScale().subscribeVisibleLogicalRangeChange(guvenli(KZ_KIMLIK, () => { if (gosterge.acik(KZ_KIMLIK)) kzKatmani.guncelle(); }));

modulHazir("killzone");
