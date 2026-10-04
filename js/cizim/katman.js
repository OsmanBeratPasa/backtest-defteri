"use strict";

// Çizim katmanı: çizimleri grafiğe çizer, tutamakları, fiyat eksenindeki etiketleri ve otomatik ölçeğe
// katılan fiyatları verir. js/cizim/cekirdek.js'ten sonra yüklenir.
//
// Grafik kütüphanesinin hazır çizim aracı yok; çizimler kütüphanenin "primitive" katmanına
// kendi elimizle canvas'a çiziliyor.
//
// Yalıtım: her çizim ayrı korunur (cekirdek.js turCagir). Çizilirken hata veren çizim o karede atlanır,
// öbürleri çizilir; art arda hata verirse o oturumda kapatılır ve bir kez bildirilir.

const CIZIM_TUTAMAK_RENK = "#2962ff";

// ─── Grafik katmanı ──────────────────────────────────────────────────────────
// Lightweight Charts "primitive": grafik her yeniden çizildiğinde bizim çizimlerimizi de çizer.
const cizimKatmani = {
  guncelle: () => {},
  attached({ requestUpdate }) { this.guncelle = requestUpdate; },
  detached() {},
  updateAllViews() {},
  paneViews() {
    return [{
      zOrder: () => "top",
      renderer: () => ({
        draw: guvenli("katman", (hedef) => hedef.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
          if (!durum.mumlar) return;
          const hepsi = [...cizimler(), ...(cizim.yapim ? [cizim.yapim.c] : [])];
          for (const c of hepsi) {
            const tur = cizim.turler[c.tur];
            if (!tur || cizimKapali.has(c.id)) continue;
            const secili = c.id === cizim.secili;
            // Her çizim ayrı korunur: hata veren bu karede atlanır, art arda hata verirse kapatılır.
            ctx.save();
            try {
              tur.ciz(ctx, c, mediaSize, secili, cizimStili(c));
              if (cizimHataSayisi.size) cizimHataSayisi.delete(`${c.id}|ciz`);
            } catch (e) {
              cizimHatasi(c, "ciz", e);
            }
            ctx.restore();
            if (!c.kilitli && (secili || c.id === cizim.uzerinde)) tutamaklariCiz(ctx, c, secili);
          }
        })),
      }),
    }];
  },
  // Otomatik fiyat ölçeği yalnızca mumlara bakar; bir tür "olcek(c)" ile fiyat verirse (açık işlemin
  // stop ve hedefi) ölçek onları da içine alır, böylece kutu ekrandan taşmaz.
  autoscaleInfo: guvenli("katman", () => {
    if (!durum.mumlar) return null;
    // Sürüklenen çizimin sürükleme başındaki hâli kullanılır: yoksa ölçek tutamağın peşine düşer,
    // tutamak ekranın kenarına çekildikçe ölçek büyür ve çizgi fareden kaçar.
    const s = cizim.surukle;
    const fiyatlar = cizimler().flatMap((c) =>
      turCagir(s?.c === c ? { ...c, n: s.kopya } : c, "olcek", null) || []).filter(Number.isFinite);
    if (!fiyatlar.length) return null;
    return { priceRange: { minValue: Math.min(...fiyatlar), maxValue: Math.max(...fiyatlar) } };
  }, null),
  // Fiyat eksenindeki etiketler (yatay çizgi ve pozisyon kutusu seviyeleri).
  priceAxisViews: guvenli("katman", () => {
    if (!durum.mumlar) return [];
    const etiketler = [];
    for (const c of cizimler()) {
      const e = turCagir(c, "eksen", null);
      if (!e) continue;
      for (const { p, renk } of [].concat(e)) {
        if (!Number.isFinite(p)) continue;
        etiketler.push({
          coordinate: () => yHesapla(p) ?? -100,
          text: () => fiyatYaz(p),
          textColor: () => "#ffffff",
          backColor: () => renk,
          visible: () => true,
          tickVisible: () => true,
        });
      }
    }
    return etiketler;
  }, []),
};
mumSerisi.attachPrimitive(cizimKatmani);

// Çizimleri yeniden çizdirir ve "cizim" olayını yayar: çizimlerde ya da seçimde bir şey değişti
// (seçili çizim çubuğu bunu dinler). Sürüklerken her fare hareketinde çağrılır; dinleyenler ucuz olmalı.
const yenidenCiz = () => { cizimKatmani.guncelle(); olay.yay("cizim"); };

function tutamakKonumlari(c) {
  return (turCagir(c, "tutamaklar", []) || []).map((h) => ({ ...h, x: xHesapla(h.t), y: yHesapla(h.p) }));
}

// Seçili çizimde tam, yalnızca üstünde durulan çizimde soluk daireler.
function tutamaklariCiz(ctx, c, secili) {
  for (const { x, y } of tutamakKonumlari(c)) {
    if (x == null || y == null) continue;
    ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.globalAlpha = secili ? 1 : 0.6;
    ctx.fillStyle = renkler().zemin; // grafiğin zemini: dairenin içi boş görünür
    ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = CIZIM_TUTAMAK_RENK; ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// Yeni bir tür kaydedilince (araç dosyası yüklendi) o türün çizimleri çizilebilir olur.
olay.dinle("turler", () => { if (durum.mumlar) cizimKatmani.guncelle(); }, "katman");

modulHazir("katman");
