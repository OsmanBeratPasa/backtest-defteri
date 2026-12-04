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
// Her biri ayrı açılıp kapanır (ayar.killzone). Grafikte mumların arkasına (zOrder "bottom") soluk bir dikey bant ve
// altında adı (üstte gösterge satırlarıyla çakışmasın diye); "Yüksek / düşük" açıksa bandın içinde o aralığın en yüksek ve en düşük fiyatı kesik çizgiyle.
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
const KZ_EN_COK_GUN = 400; // ekranda bundan çok gün varsa (çok uzaklaşınca) çizilmez: bantlar zaten okunmaz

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

// Ekrandaki (ve açılmış) mumlara düşen killzone'lar: [{ bolge, ja, jb, yuksek, dusuk }]. Saf: durum, ayar okur.
function kzAraliklar() {
  if (!durum.mumlar || !(ZD[durum.zd] <= KZ_EN_BUYUK_ZD)) return [];
  const r = gorunenDizi();
  if (!r) return [];
  const m = durum.mumlar, p = durum.parite, a = kzAyar();
  const bas = Math.max(0, Math.floor(r.from)), son = Math.min(durum.i, Math.ceil(r.to));
  if (bas > son) return [];
  // Ekranın NY günleri: bir gün öncesinden başlanır (Asya bir önceki NY akşamı açılır).
  const nyBas = Math.floor(nySaati(p, m[bas][0]) / 86400) - 1, nySon = Math.floor(nySaati(p, m[son][0]) / 86400);
  if (nySon - nyBas > KZ_EN_COK_GUN) return [];
  const sonuc = [];
  for (let gun = nyBas; gun <= nySon; gun++) {
    for (const bolge of KZ_BOLGELER) {
      if (!a[bolge[0]]) continue;
      const t0 = nydenGrafik(p, gun * 86400 + bolge[2] * 60), t1 = t0 + bolge[3] * 60;
      const ja = kzIlkMum(m, t0), jb = Math.min(kzIlkMum(m, t1) - 1, durum.i);
      if (ja > jb || jb < bas || ja > son) continue;
      let yuksek = -Infinity, dusuk = Infinity;
      for (let j = ja; j <= jb; j++) { if (m[j][2] > yuksek) yuksek = m[j][2]; if (m[j][3] < dusuk) dusuk = m[j][3]; }
      sonuc.push({ bolge, ja, jb, yuksek, dusuk });
    }
  }
  return sonuc;
}

function kzCiz(ctx, boyut) {
  if (!gosterge.acik(KZ_KIMLIK)) return;
  const a = kzAyar();
  ctx.font = "11px system-ui, sans-serif";
  ctx.textBaseline = "bottom";
  for (const z of kzAraliklar()) {
    const x0 = diziX(z.ja - 0.5), x1 = diziX(z.jb + 0.5);
    if (x0 == null || x1 == null || x1 < 0 || x0 > boyut.width) continue;
    const renk = masaRengi(z.bolge[4]);
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = renk;
    ctx.fillRect(x0, 0, x1 - x0, boyut.height);
    ctx.globalAlpha = 0.85;
    if (x1 - x0 > 24) {
      ctx.fillStyle = renk;
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, boyut.height - 20, x1 - x0, 20); ctx.clip();
      ctx.fillText(z.bolge[1], x0 + 4, boyut.height - 4);
      ctx.restore();
    }
    if (a.seviye) {
      ctx.strokeStyle = renk;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      for (const p of [z.yuksek, z.dusuk]) {
        const y = mumSerisi.priceToCoordinate(p);
        if (y == null) continue;
        const yy = Math.round(y) + 0.5;
        ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke();
      }
      ctx.setLineDash([]);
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
      <label class="onay-kap"><input data-kz="seviye" type="checkbox" class="onay-kutu"> Yüksek / düşük çizgileri</label>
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
